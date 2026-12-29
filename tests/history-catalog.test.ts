import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { SessionId } from '@deepseek-ai/dsh-session'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import { ContextStore } from '../src/store.ts'
import { HistoryCatalog, CATALOG_PROMPT, historyParts, validateCatalog } from '../src/history-catalog.ts'
import { ROUTING_PROMPT, RouterFailure } from '../src/llm-router.ts'
import { harness, ask, FixtureModel, textResponse, peered } from './harness.ts'

test('native catalog routes use buffered HTTP reads, validate mounts and withdraw on disposal', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-http-'))
  const app = await harness(root)
  // Already-authenticated dispatch: the test covers the native registry and body bridge contract.
  const connection = new HostConnectionService(app.ctx, [])
  const handler = peered(connection)
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    const url = new URL('http://dsh.internal/api/theone/catalog')
    assert.equal(handler.requestBodyMode({ method: 'GET', url }), 'buffered')
    const response = await handler.fetch(new Request(url))
    assert.equal(response.status, 200)
    const snapshot = await response.json()
    assert.equal(snapshot.contexts.length, app.ctx.theone.store.contexts().length)
    const mount = (contextId: string) => handler.fetch(new Request('http://dsh.internal/api/theone/context/mount', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contextId }),
    }))
    assert.equal((await mount('missing')).status, 400)
    const topic = app.ctx.theone.store.contexts()[0]
    assert.equal((await mount(topic.id)).status, 200)
    assert.equal(app.ctx.theone.store.current('test-gateway'), topic.id)
    assert.equal((await handler.fetch(new Request('http://dsh.internal/api/theone/catalog/refresh', { method: 'POST' }))).status, 409)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
  assert.equal((await handler.fetch(new Request('http://dsh.internal/api/theone/catalog'))).status, 404)
})

function fixture() {
  const model = new FixtureModel()
  model.behavior = async function* (options) {
    if (options.system === CATALOG_PROMPT) {
      assert.ok((options.maxTokens ?? 0) >= 8192)
      assert.equal(options.tools, undefined)
      assert.ok(options.sessionId)
      const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
      assert.ok(!JSON.stringify(payload).includes('sk-syntheticprivate1234567890'))
      const sets = new Map<string, number[]>()
      for (const turn of payload.turns) {
        const title = turn.text.includes('显卡') ? '显卡部署' : turn.text.includes('实验') ? '论文实验' : '论文方法'
        sets.set(title, [...sets.get(title) ?? [], turn.seq])
      }
      yield* textResponse(JSON.stringify({ topics: [...sets].map(([title, turns]) => {
        const context = payload.contexts.find((c: { id: string; title: string }) => payload.ownedContextId ? c.id === payload.ownedContextId : c.title === title)
        const groupTitle = title === '显卡部署' ? '模型部署' : '论文研究'
        const group = payload.groups.find((g: { title: string }) => g.title === groupTitle)
        return { contextId: context?.id ?? null, title, summary: title + '的历史资料', entities: [title], keywords: [title], lastState: '正在处理', turns,
          groupId: group?.id ?? null, groupTitle: group ? null : groupTitle, groupSummary: groupTitle + '相关事项' }
      }) }))
    } else if (options.system?.startsWith(ROUTING_PROMPT)) {
      const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
      const found = payload.contexts.find((c: { title: string }) => c.title === '论文方法')
      yield* textResponse(JSON.stringify({ action: 'EXISTING', contextId: found.id, title: null, question: null, reason: '继续论文方法' }))
    } else yield* textResponse('测试回答')
  }
  return model
}

async function source(app: Awaited<ReturnType<typeof harness>>, root: string, ...messages: string[]) {
  const handle = await app.ctx.agents.create({ sessionId: SessionId(randomUUID()), meta: { cwd: root }, agentOptions: { provider: 'fixture', model: 'fixture' } })
  for (const message of messages) assert.equal((await ask(handle.agent, message)).end?.data.reason.kind, 'completed')
  return handle.agent
}

test('changed turn ranges can trigger re-extraction, but null keeps the archived owner and unchanged fingerprints make no model call', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-null-'))
  const model = fixture(), base = model.behavior!
  const payloads: { contexts: { id: string }[]; turns: { seq: number; contextId?: string | null }[] }[] = []
  model.behavior = async function* (options) {
    if (options.system !== CATALOG_PROMPT) { yield* base(options); return }
    const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
    payloads.push(payload)
    yield* textResponse(JSON.stringify({ topics: [{ contextId: null, title: '女孩', summary: '意图待澄清', entities: [], keywords: [],
      lastState: '待澄清', turns: payload.turns.map((t: { seq: number }) => t.seq), groupId: null, groupTitle: '待归类', groupSummary: '' }] }))
  }
  const app = await harness(root, model)
  const store = app.ctx.theone.store
  const catalog = new HistoryCatalog(app.ctx, store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const old = await source(app, root, '女孩')
    await catalog.refresh()
    const seq = payloads[0].turns[0].seq, id = store.indexedTurn(old.id, seq)!.contextId
    const count = store.contexts().length
    for (let i = 0; i < 3; i++) {
      store.replaceHidden([{ id, reason: 'archived' }])
      // A title event extends the last turn's range/fingerprint even without another user message.
      old.session.append('session/title', { title: `标题${i}`, messageSeqs: [], source: { kind: 'user' } })
      await catalog.refresh()
      assert.equal(payloads.length, i + 2)
      assert.ok(payloads.at(-1)!.contexts.some(c => c.id === id), 'hidden owners are still offered to the catalog model')
      assert.equal(payloads.at(-1)!.turns[0].contextId, id, 'the model sees which turn already belongs to which topic')
      assert.equal(store.indexedTurn(old.id, seq)?.contextId, id)
      assert.equal(store.contexts().length, count)
    }
    store.markIndex(old.id, -1, 'ready')
    await catalog.refresh()
    assert.equal(payloads.length, 4, 'resetting through_seq alone must not re-extract unchanged turns')
    assert.equal(store.indexState(old.id)?.throughSeq, old.session.snapshotEvents().at(-1)!.seq)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('catalog refresh repairs legacy duplicates after observing live Worker sessions', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-auto-repair-'))
  const app = await harness(root, fixture())
  const store = app.ctx.theone.store
  const catalog = new HistoryCatalog(app.ctx, store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const old = await source(app, root, '女孩')
    const { parts } = historyParts(old.session.snapshotEvents())
    store.importTopics(old.id, root, parts, [{ contextId: null, title: '女孩', summary: '待澄清', entities: [], keywords: [],
      lastState: '待澄清', turns: parts.map(p => p.seq), groupId: null, groupTitle: '待归类', groupSummary: '' }])
    const owner = store.indexedTurn(old.id, parts[0].seq)!.contextId
    store.markIndex(old.id, old.session.snapshotEvents().at(-1)!.seq, 'ready')
    const db = (store as unknown as { db: import('node:sqlite').DatabaseSync }).db
    for (const id of ['empty-duplicate', 'live-worker']) {
      store.seed([{ id, title: id, summary: '待澄清', entities: [], keywords: [], lastState: '' }])
      db.prepare('INSERT INTO context_origins VALUES (?, ?, ?)').run(id, old.id, root)
    }
    const worker = store.contexts().find(c => c.id === 'live-worker')!.workingSessionId
    await app.ctx.agents.create({ sessionId: SessionId(worker), meta: { cwd: root }, agentOptions: { provider: 'fixture', model: 'fixture' } })
    await catalog.refresh()
    assert.ok(!store.contexts().some(c => c.id === 'empty-duplicate'))
    assert.ok(store.contexts().some(c => c.id === 'live-worker'))
    assert.deepEqual(store.merges().map(m => [m.sourceId, m.targetId]), [['empty-duplicate', owner]])
    store.unmergeTopic('empty-duplicate')
    await catalog.refresh()
    assert.ok(store.contexts().some(c => c.id === 'empty-duplicate'), 'refresh respects an undone repair')
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('catalog incrementally indexes DSH histories, splits mixed sessions and groups related independent topics', { timeout: 60000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-'))
  const model = fixture()
  let app = await harness(root, model, { routerMode: 'llm' })
  let catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const mixed = await source(app, root, '论文方法：视频注意力设计 sk-syntheticprivate1234567890', '显卡部署：配置 Qwen')
    const experiments = await source(app, root, '论文实验：比较视频注意力实验')
    const original = JSON.stringify(mixed.session.snapshotEvents())
    await catalog.refresh()
    assert.deepEqual(new Set(model.requests.filter(r => r.system === CATALOG_PROMPT).map(r => r.sessionId)), new Set([mixed.id, experiments.id]))
    assert.equal(JSON.stringify(mixed.session.snapshotEvents()), original)
    let snapshot = catalog.snapshot()
    const imported = snapshot.contexts.filter(c => ['论文方法', '论文实验', '显卡部署'].includes(c.title))
    assert.equal(imported.length, 3)
    const group = snapshot.groups.find(g => g.title === '论文研究')!
    assert.equal(group.contextIds.length, 2)
    assert.equal(snapshot.groups.find(g => g.title === '模型部署')!.contextIds.length, 1)
    const paper = imported.find(c => c.title === '论文方法')!
    const gpu = imported.find(c => c.title === '显卡部署')!
    assert.equal(app.ctx.theone.store.origin(paper.id)?.cwd, root)
    assert.notEqual(paper.workingSessionId, mixed.id)
    const paperRanges = app.ctx.theone.store.sourceRanges(paper.id)
    const gpuRanges = app.ctx.theone.store.sourceRanges(gpu.id)
    assert.equal(paperRanges.length, 1); assert.equal(gpuRanges.length, 1)
    assert.ok(paperRanges[0].kind === 'bounded' && gpuRanges[0].kind === 'bounded' && paperRanges[0].endSeq < gpuRanges[0].startSeq)
    const calls = model.requests.filter(r => r.system === CATALOG_PROMPT).length
    await catalog.refresh()
    assert.equal(model.requests.filter(r => r.system === CATALOG_PROMPT).length, calls)
    await ask(experiments, '论文实验：增加对照实验')
    await catalog.refresh()
    assert.equal(catalog.snapshot().contexts.filter(c => c.title === '论文实验').length, 1)
    assert.equal(catalog.snapshot().groups.find(g => g.title === '论文研究')!.contextIds.length, 2)
    await catalog.close(); await app.close()
    app = await harness(root, model, { routerMode: 'llm' })
    catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
    await catalog.refresh()
    snapshot = catalog.snapshot()
    assert.equal(snapshot.contexts.find(c => c.title === '论文方法')!.id, paper.id)
    assert.equal(snapshot.groups.find(g => g.title === '论文研究')!.id, group.id)
    app.ctx.theone.store.mount('test-gateway', paper.id)
    const continued = await ask(app.gateway, '继续论文方法')
    assert.equal(continued.end?.data.reason.kind, 'completed')
    assert.equal(app.ctx.theone.store.route(continued.input.id)?.decision.action, 'KEEP')
    assert.equal(app.ctx.agents.get(SessionId(paper.workingSessionId))?.session.header.cwd, root)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('catalog validates every turn and rejects unknown references before any write', () => {
  const parts = [{ seq: 10, endSeq: 20, text: '参考', fingerprint: 'a' }]
  const row = { contextId: null, title: '论文', summary: '写作', entities: [], keywords: [], lastState: '进行中', turns: [10], groupId: null, groupTitle: '研究', groupSummary: '' }
  assert.equal(validateCatalog({ topics: [row] }, parts, [], []).length, 1)
  assert.equal(validateCatalog({ topics: [{ ...row, groupSummary: null }] }, parts, [], [])[0].groupSummary, '')
  assert.equal(validateCatalog({ topics: [{ ...row, groupSummary: undefined }] }, parts, [], [])[0].groupSummary, '')
  assert.equal(validateCatalog({ topics: [{ ...row, groupSummary: 'x'.repeat(300) }] }, parts, [], [])[0].groupSummary.length, 200)
  for (const value of [
    { topics: [{ ...row, contextId: 'invented' }] }, { topics: [{ ...row, groupId: 'invented', groupTitle: null }] },
    { topics: [{ ...row, turns: [11] }] }, { topics: [{ ...row, turns: [] }] },
    { topics: [row, row] }, { topics: [{ ...row, summary: 'x'.repeat(801) }] },
    { topics: [{ ...row, groupSummary: 42 }] },
  ]) assert.throws(() => validateCatalog(value, parts, [], []), RouterFailure)
  assert.throws(() => validateCatalog({ topics: [row] }, parts, ['owned'], [], 'owned'), RouterFailure)
})

test('catalog only reuses successful compaction summaries and leaves full historical answers out of compressed input', () => {
  const events = [
    { seq: 0, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '论文方法' }] } },
    { seq: 1, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'FULL_OLD_ANSWER' }] } } },
    { seq: 2, type: 'compaction/summary', data: { compactionId: 'good', shadowedSeqs: [0, 1], summary: [{ type: 'text', text: '已完成的摘要 sk-syntheticprivate1234567890' }] } },
    { seq: 3, type: 'compaction/end', data: { compactionId: 'good' } },
    { seq: 4, type: 'compaction/summary', data: { compactionId: 'bad', shadowedSeqs: [0], summary: [{ type: 'text', text: 'FAILED_SUMMARY' }] } },
    { seq: 5, type: 'compaction/end', data: { compactionId: 'bad', error: 'failed' } },
  ] as unknown as SessionEvent[]
  const result = historyParts(events)
  assert.equal(result.summaries.length, 1)
  assert.ok(!JSON.stringify(result).includes('sk-syntheticprivate1234567890'))
  assert.ok(!JSON.stringify(result).includes('FAILED_SUMMARY'))
  assert.ok(!result.parts[0].text.includes('FULL_OLD_ANSWER'))
  assert.equal(result.parts[0].seq, 0); assert.equal(result.parts[0].endSeq, 5)
})

test('one unreadable history is isolated and invalid model output cannot create catalog records', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-error-'))
  const model = fixture()
  const app = await harness(root, model)
  const catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const good = await source(app, root, '论文方法：测试资料')
    const bad = await source(app, root, '显卡部署：坏的来源')
    const read = app.ctx.sessionQuery.readSession.bind(app.ctx.sessionQuery)
    app.ctx.sessionQuery.readSession = async id => { if (id === bad.id) throw new Error('private error'); return read(id) }
    await catalog.refresh()
    assert.ok(app.ctx.theone.store.contexts().some(c => c.title === '论文方法'))
    assert.ok(!app.ctx.theone.store.contexts().some(c => c.title === '显卡部署'))
    assert.equal(catalog.snapshot().status.failed, 1)
    assert.equal(catalog.incomplete, true)
    await ask(good, '论文实验：新的资料')
    model.behavior = async function* (options) { if (options.system === CATALOG_PROMPT) yield* textResponse('{"topics":[]}'); else yield* textResponse('测试回答') }
    const before = JSON.stringify(app.ctx.theone.store.groups())
    await catalog.refresh()
    assert.equal(JSON.stringify(app.ctx.theone.store.groups()), before)
    assert.ok(!app.ctx.theone.store.contexts().some(c => c.title === '论文实验'))
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('catalog cancellation does not commit a partially generated descriptor', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-cancel-'))
  const model = fixture()
  const app = await harness(root, model)
  const catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    await source(app, root, '论文方法：取消测试')
    let entered!: () => void
    const started = new Promise<void>(resolve => { entered = resolve })
    model.behavior = async function* (options) {
      entered()
      await new Promise<void>(resolve => options.signal!.addEventListener('abort', () => resolve(), { once: true }))
      options.signal!.throwIfAborted()
    }
    const running = catalog.refresh()
    await started; await catalog.close(); await assert.rejects(running)
    assert.equal(app.ctx.theone.store.groups().length, 0)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('related groups remain separate from per-topic working sessions', () => {
  const store = new ContextStore(':memory:')
  try {
    const topic = (title: string, seq: number) => ({ contextId: null, title, summary: title, entities: [], keywords: [], lastState: '待处理', turns: [seq], groupId: null, groupTitle: '论文研究', groupSummary: '相关项目' })
    store.importTopics('source', '/tmp', [{ seq: 0, endSeq: 4, text: '', fingerprint: 'a' }, { seq: 5, endSeq: 8, text: '', fingerprint: 'b' }], [topic('方法设计', 0), topic('实验分析', 5)])
    assert.equal(store.groups().length, 1)
    assert.equal(store.groups()[0].contextIds.length, 2)
    assert.equal(new Set(store.contexts().map(c => c.workingSessionId)).size, 2)
  } finally { store.close() }
})

test('while history is still being catalogued, a message about an old chat that cannot be found starts a topic instead of asking', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-admission-'))
  const model = fixture()
  const app = await harness(root, model, { routerMode: 'llm', historyCatalog: true })
  try {
    app.ctx.theone.store.setCatalogConsent('granted')
    const old = await source(app, root, '论文方法：历史项目')
    const originalRead = app.ctx.sessionQuery.readSession.bind(app.ctx.sessionQuery)
    app.ctx.sessionQuery.readSession = async id => { if (id === old.id) throw new Error('unavailable'); return originalRead(id) }
    await app.ctx.theone.catalog!.refresh()
    const originalBehavior = model.behavior!
    model.behavior = async function* (options) {
      if (options.system?.startsWith(ROUTING_PROMPT)) {
        const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
        const standalone = payload.text.includes('https://www.bilibili.com/video/BV1mSffBFE4A/')
        assert.equal(payload.historyIncomplete, app.ctx.theone.catalog!.incomplete)
        yield* textResponse(JSON.stringify({ action: 'CREATE', contextId: null, title: standalone ? '音频下载' : '摄影学习', question: null, reason: standalone ? '链接和目标完整，可独立执行' : '旧话题未找到', historyIndependent: standalone }))
      }
      else yield* originalBehavior(options)
    }
    const before = app.ctx.theone.store.contexts().length
    // The topic can still search its history itself; nothing stops the user to ask which chat they meant.
    const unresolved = await ask(app.gateway, '继续昨天那个摄影计划')
    assert.equal(unresolved.end?.data.reason.kind, 'completed')
    assert.equal(app.ctx.theone.store.route(unresolved.input.id)?.decision.action, 'CREATE')
    assert.equal(app.ctx.theone.store.route(unresolved.input.id)?.decision.historyIndependent, false)
    assert.ok(app.ctx.theone.store.contexts().some(c => c.title === '摄影学习'))
    const download = await ask(app.gateway, '帮我下载 https://www.bilibili.com/video/BV1mSffBFE4A/ 这个音频到桌面最高码率')
    assert.equal(download.end?.data.reason.kind, 'completed')
    assert.equal(download.output, '测试回答')
    const route = app.ctx.theone.store.route(download.input.id)!
    assert.equal(route.decision.action, 'CREATE')
    assert.equal(route.decision.historyIndependent, true)
    assert.equal(app.ctx.theone.store.contexts().length, before + 2)
    assert.equal(app.ctx.theone.catalog!.incomplete, true)
    const context = app.ctx.theone.store.contexts().find(c => c.id === route.decision.contextId)!
    assert.ok(app.ctx.agents.get(SessionId(context.workingSessionId)))
    app.ctx.sessionQuery.readSession = originalRead
    await app.ctx.theone.catalog!.refresh()
    assert.equal(app.ctx.theone.catalog!.incomplete, false)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('candidate miss is reviewed against remaining catalog before an implicit new topic is created', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-review-'))
  const model = fixture()
  const app = await harness(root, model, { routerMode: 'llm', historyCatalog: true })
  try {
    await app.ctx.theone.catalog!.refresh()
    app.ctx.theone.store.seed(Array.from({ length: 22 }, (_, i) => ({ id: 'old-' + String(i).padStart(3, '0'), title: '独立事项' + i, summary: '历史项目', entities: [], keywords: [], lastState: '待续' })))
    app.ctx.theone.store.seed([{ id: 'z-target', title: '旧论文方法', summary: '论文方法设计', entities: [], keywords: [], lastState: '待续' }])
    app.ctx.theone.catalog!.candidates = async () => app.ctx.theone.store.contexts().slice(0, 16)
    model.behavior = async function* (options) {
      if (options.system?.startsWith(ROUTING_PROMPT)) {
        const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
        yield* textResponse(JSON.stringify(payload.contexts.some((c: { id: string }) => c.id === 'z-target')
          ? { action: 'EXISTING', contextId: 'z-target', title: null, question: null, reason: '找到原来的论文' }
          : { action: 'CREATE', contextId: null, title: '论文新工作', question: null, reason: '首批没有候选', historyIndependent: true }))
      } else yield* textResponse('继续旧论文')
    }
    const count = app.ctx.theone.store.contexts().length
    const result = await ask(app.gateway, '继续以前论文那个方法')
    assert.equal(result.output, '继续旧论文')
    assert.equal(app.ctx.theone.store.route(result.input.id)?.decision.contextId, 'z-target')
    assert.equal(app.ctx.theone.store.contexts().length, count)
    // The first page's new topic, its second look, then the rest of the catalog.
    assert.equal(model.requests.filter(r => r.system?.startsWith(ROUTING_PROMPT)).length, 3)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('when history search fails the classifier sees the whole catalog instead of the user being asked to retry', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-search-failure-'))
  const model = fixture()
  const offered: string[][] = []
  model.behavior = async function* (options) {
    if (options.system?.startsWith(ROUTING_PROMPT)) {
      const payload = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join(''))
      offered.push(payload.contexts.map((c: { id: string }) => c.id))
      yield* textResponse(JSON.stringify({ action: 'EXISTING', contextId: 'ctx_thesis', title: null, question: null, reason: '论文' }))
    } else yield* textResponse('测试回答')
  }
  const app = await harness(root, model, { routerMode: 'llm', historyCatalog: true })
  try {
    await app.ctx.theone.catalog!.refresh()
    app.ctx.theone.catalog!.candidates = async () => { throw new Error('private backend details') }
    const result = await ask(app.gateway, '继续上次的论文')
    assert.equal(result.output, '测试回答')
    assert.equal(app.ctx.theone.store.route(result.input.id)?.decision.contextId, 'ctx_thesis')
    assert.deepEqual(offered[0].sort(), app.ctx.theone.store.contexts().map(c => c.id).sort())
    const receipt = app.ctx.theone.store.recentRoutes('test-gateway', 1)[0].receipt as { errorCode?: string }
    assert.equal(receipt.errorCode, 'HISTORY_SEARCH_UNAVAILABLE')
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('broken native FTS still routes known topics and admits independent CREATE', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-fts-fallback-'))
  const model = fixture()
  const base = model.behavior!
  model.behavior = async function* (options) {
    const text = options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join('')
    if (options.system?.startsWith(ROUTING_PROMPT) && JSON.parse(text).text.startsWith('我想开始一件全新的事项'))
      yield* textResponse(JSON.stringify({ action: 'CREATE', contextId: null, title: JSON.parse(text).text, question: null, reason: '无匹配目录' }))
    else yield* base(options)
  }
  const app = await harness(root, model, { historyCatalog: true, routerMode: 'llm' })
  try {
    const target = { id: 'topic-paper', title: '论文方法', summary: '论文的研究方法', entities: ['论文'], keywords: ['论文方法'], lastState: '进行中' }
    app.ctx.theone.store.seed([target, ...Array.from({ length: 20 }, (_, i) => ({ ...target, id: `filler-${i}`, title: `无关话题 ${i}`, entities: [], keywords: [] }))])
    const originalSearch = app.ctx.sessionQuery.searchSessions.bind(app.ctx.sessionQuery)
    app.ctx.sessionQuery.searchSessions = async () => { throw new Error('Native migration failure') }
    const continued = await ask(app.gateway, '继续论文方法')
    assert.equal(continued.output, '测试回答')
    assert.equal(app.ctx.theone.store.route(continued.input.id)?.decision.contextId, target.id)
    assert.equal(app.ctx.theone.catalog!.snapshot().status.searchUnavailable, true)
    await app.ctx.theone.catalog!.refresh()
    const count = app.ctx.theone.store.contexts().length
    const uncertain = await ask(app.gateway, '我想开始一件全新的事项')
    assert.equal(app.ctx.theone.store.route(uncertain.input.id)?.decision.action, 'CREATE')
    assert.equal(app.ctx.theone.store.contexts().length, count + 1)
    app.ctx.sessionQuery.searchSessions = originalSearch
    await app.ctx.theone.catalog!.refresh()
    const fresh = await ask(app.gateway, '我想开始一件全新的事项：第二件')
    assert.equal(app.ctx.theone.catalog!.snapshot().status.searchUnavailable, false)
    assert.equal(app.ctx.theone.store.route(fresh.input.id)?.decision.action, 'CREATE')
    assert.equal(app.ctx.theone.store.contexts().length, count + 2)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})


test('with a large catalog, a message about an old chat that the review cannot find starts a topic instead of asking', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-review-limit-'))
  const model = fixture()
  const app = await harness(root, model, { routerMode:'llm', historyCatalog:true })
  try {
    await app.ctx.theone.catalog!.refresh()
    app.ctx.theone.store.seed(Array.from({length:70},(_,i)=>({id:`large-${i}`,title:`历史项目 ${i}`,summary:'一个不同的项目',entities:[],keywords:[],lastState:'待续'})))
    app.ctx.theone.catalog!.candidates = async () => app.ctx.theone.store.contexts().slice(0,16)
    model.behavior = async function* (options) {
      if (options.system?.startsWith(ROUTING_PROMPT)) {
        const payload = JSON.parse(options.messages[0].content.filter(b=>b.type==='text').map(b=>b.text).join(''))
        yield* textResponse(JSON.stringify({action:'CREATE',contextId:null,title:payload.text.slice(0,12),question:null,reason:'首批未匹配',historyIndependent:payload.text.includes('https://example.com/guide.pdf')}))
      } else yield* textResponse('Worker 已收到完整请求')
    }
    const count = app.ctx.theone.store.contexts().length
    const unresolved = await ask(app.gateway,'继续上次的资料下载')
    assert.equal(unresolved.output,'Worker 已收到完整请求')
    assert.equal(app.ctx.theone.store.route(unresolved.input.id)?.decision.action,'CREATE')
    assert.equal(app.ctx.theone.store.contexts().length,count+1)
    const standalone = await ask(app.gateway,'把 https://example.com/guide.pdf 保存到桌面')
    assert.equal(standalone.output,'Worker 已收到完整请求')
    assert.equal(app.ctx.theone.store.route(standalone.input.id)?.decision.action,'CREATE')
    assert.equal(app.ctx.theone.store.contexts().length,count+2)
  } finally { await app.close(); await rm(root,{recursive:true,force:true}) }
})

test('catalog offers same-directory and newest topics, not an arbitrary slice by id', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-offer-'))
  const model = fixture()
  const original = model.behavior!
  let offered: string[] = []
  model.behavior = async function* (options) {
    if (options.system === CATALOG_PROMPT)
      offered = JSON.parse(options.messages[0].content.filter(b => b.type === 'text').map(b => b.text).join('')).contexts.map((c: { id: string }) => c.id)
    yield* original(options)
  }
  const app = await harness(root, model)
  const catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const store = app.ctx.theone.store
    store.importTopics('elsewhere', root, [{ seq: 0, endSeq: 1, text: '', fingerprint: 'x' }], [{ contextId: null, title: '同目录旧项目', summary: '旧项目',
      entities: [], keywords: [], lastState: '待续', turns: [0], groupId: null, groupTitle: '研究', groupSummary: '' }])
    const sameDirectory = store.contexts().find(c => c.title === '同目录旧项目')!.id
    store.seed(Array.from({ length: 30 }, (_, i) => ({ id: 'old-' + String(i).padStart(3, '0'), title: '独立事项' + i, summary: '历史', entities: [], keywords: [], lastState: '待续' })))
    store.seed([{ id: 'a-newest', title: '最新项目', summary: '刚创建', entities: [], keywords: [], lastState: '待续' }])
    await source(app, root, '论文方法：新的资料')
    await catalog.refresh()
    assert.equal(offered.length, 24)
    assert.ok(offered.includes(sameDirectory))
    assert.ok(offered.includes('a-newest'))
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('a scan in progress does not make an indexed catalog incomplete', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-settled-'))
  const model = fixture()
  const app = await harness(root, model)
  const catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const history = await source(app, root, '论文方法：资料')
    await catalog.refresh()
    assert.equal(catalog.incomplete, false)
    await ask(history, '论文方法：新的进展')
    const original = model.behavior!
    let entered!: () => void, release!: () => void
    const started = new Promise<void>(resolve => { entered = resolve })
    const gate = new Promise<void>(resolve => { release = resolve })
    model.behavior = async function* (options) {
      if (options.system === CATALOG_PROMPT) { entered(); await gate }
      yield* original(options)
    }
    const running = catalog.refresh()
    await started
    assert.equal(catalog.snapshot().status.running, true)
    assert.equal(catalog.incomplete, false)
    release(); await running
    assert.equal(catalog.incomplete, false)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('a topic the user deleted counts as handled, so the catalog completes when its conversation grows', { timeout: 60000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-catalog-dismissed-'))
  const app = await harness(root, fixture(), { routerMode: 'llm' })
  const catalog = new HistoryCatalog(app.ctx, app.ctx.theone.store, () => ({ provider: 'fixture', model: 'fixture' }))
  try {
    const mixed = await source(app, root, '论文方法：视频注意力设计', '显卡部署：配置 Qwen')
    await catalog.refresh()
    assert.equal(catalog.incomplete, false)
    const gpu = catalog.snapshot().contexts.find(c => c.title === '显卡部署')!
    app.ctx.theone.store.deleteTopic(gpu.id)
    // The conversation grows after the deletion: it is read again, and the deleted part stays out.
    await ask(mixed, '论文方法：补一段相关工作')
    await catalog.refresh()
    assert.equal(catalog.snapshot().contexts.some(c => c.title === '显卡部署'), false)
    assert.equal(catalog.snapshot().status.pending, 0)
    assert.equal(catalog.incomplete, false)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('standalone DSH search ranks only the authorized part of a mixed session, with the legacy index closed', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-standalone-search-'))
  const app = await harness(root, fixture())
  const store = app.ctx.theone.store
  const catalog = new HistoryCatalog(app.ctx, store, () => ({ provider: 'fixture', model: 'fixture' }), 60000, 64, true)
  try {
    const session = await source(app, root, 'beforemarker', '星河蓝图')
    await app.ctx.sessions.flush(session.session)
    const turns = session.session.snapshotEvents().filter(e => e.type === 'user/message' && e.data.source.kind === 'user')
    assert.equal(turns.length, 2)
    store.seed([...Array.from({ length: 20 }, (_, i) => 'filler-' + i), 'zz-first', 'zz-last'].map(id =>
      ({ id, title: id, summary: 'other', entities: [], keywords: [], lastState: '' })))
    for (const [i, id] of ['zz-first', 'zz-last'].entries())
      store.addSource(id, session.id, { startSeq: turns[i].seq, endSeq: turns[i].seq })
    const Search = (await import('@deepseek-ai/dsh-session-search-sqlite')).default
    await app.ctx.plugin(Search, { indexPath: ':memory:', warmup: false })
    const search = app.ctx.sessionSearch
    const runSearch = search.search.bind(search)
    const requests: (readonly string[])[] = []
    search.search = (query, options) => { requests.push(query.includeSessionIds ?? []); return runSearch(query, options) }
    let legacy = 0
    app.ctx.sessionQuery.searchSessions = async () => { legacy++; throw new Error('The Web query index is closed') }
    const rank = async () => (await catalog.candidates('星河蓝图')).map(t => t.id)
    assert.ok(!(await rank()).includes('zz-last'))
    assert.ok(!requests.at(-1)?.includes(session.id))
    store.setCatalogConsent('granted')
    const ranked = await rank()
    assert.ok(requests.at(-1)?.includes(session.id))
    assert.equal(ranked[0], 'zz-last')
    assert.ok(!ranked.includes('zz-first'))
    assert.equal(catalog.statusSnapshot().searchUnavailable, false)
    for (const [kind, value] of [['folder', root], ['session', session.id]] as const) {
      store.setCatalogExcluded(kind, value, true)
      assert.ok(!(await rank()).includes('zz-last'))
      assert.ok(!requests.at(-1)?.includes(session.id))
      store.setCatalogExcluded(kind, value, false)
    }
    store.setCatalogConsent('declined')
    assert.ok(!(await rank()).includes('zz-last'))
    assert.ok(!requests.at(-1)?.includes(session.id))
    assert.equal(legacy, 0)
  } finally { await catalog.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})
