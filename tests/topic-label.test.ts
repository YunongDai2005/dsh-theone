import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DshRouter, ROUTING_PROMPT, routingPayload, validateRoutingDecision } from '../src/llm-router.ts'
import { expandDecision } from '../src/routing-experiments.ts'
import { ContextStore } from '../src/store.ts'
import { projectBubbles } from '../src/bubble-projection.ts'
import { ask, FixtureModel, harness, textResponse } from './harness.ts'

const scope = { gatewayKey: 'test-gateway', gatewayId: 'main' }
const input = { text: '规划日本旅行路线', contexts: [] }
const create = { action: 'CREATE', title: '日本旅行', reason: '新事项', historyIndependent: true }
const topic = { id: 'topic', title: '日本旅行', summary: '', entities: ['日本', '东京'], keywords: ['旅行'], lastState: '', label: '日本游' }
const labelOf = (store: ContextStore, id = 'topic') => projectBubbles(store, { scope }).topics.find(row => row.id === id)?.label

for (const row of [
  { label: '日本游', want: '日本游' },
  { label: '旅行', want: '旅行' },
  { label: '日本行程', want: '日本行程' },
  { label: 'Travel', want: 'Travel' },
  { label: ' Japan   travel ', want: 'Japan travel' },
  { label: '日本旅行规划', want: undefined },
  { label: '日', want: undefined },
  { label: '日本，旅行', want: undefined },
  { label: '旅行！', want: undefined },
  { label: 'Japan-trip', want: undefined },
  { label: 'Japan travel planning', want: undefined },
  { label: 'InternationalizationPlans', want: undefined },
  { label: 'Japan\ntravel', want: undefined },
  { label: '🙂', want: undefined },
  { label: '', want: undefined },
  { label: '   ', want: undefined },
  { label: null, want: undefined },
  { label: 42, want: undefined },
  { label: undefined, want: undefined },
]) test(`classifier label is optional and bounded: ${JSON.stringify(row.label)}`, async () => {
  let calls = 0
  const llm = {
    resolveModelInfo: async () => ({ provider: 'fixture', id: 'fixture', name: 'fixture' }),
    prepareCall: async () => ({ config: { provider: 'fixture', model: 'fixture' }, stream: function* () {
      calls++
      yield* textResponse(JSON.stringify({ ...create, label: row.label }))
    } }),
  }
  const store = new ContextStore(':memory:')
  try {
    const { decision, attempts } = await new DshRouter(llm as never, () => ({ provider: 'fixture', model: 'fixture' })).decide(input)
    assert.equal(decision.action, 'CREATE')
    assert.equal(decision.label, row.want)
    const route = store.plan('message', 'main', scope.gatewayKey, decision)
    assert.equal(store.contexts()[0].label, row.want)
    assert.equal(labelOf(store, route.decision.contextId), row.want ?? '日本旅行')
    assert.equal(calls, 1, 'a missing or invalid label must not trigger a retry or a labeling call')
    assert.equal(attempts?.length, 1)
  } finally { store.close() }
})

test('projection prefers a stored label and ignores malformed persisted labels without writing', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic, { ...topic, id: 'invalid', label: '日本旅行规划' }])
    const db = (store as any).db
    const before = db.prepare('SELECT total_changes() AS n').get()
    assert.equal(labelOf(store), '日本游')
    assert.equal(labelOf(store, 'invalid'), '日本旅行')
    assert.deepEqual(db.prepare('SELECT total_changes() AS n').get(), before)
    assert.ok(!JSON.stringify(routingPayload({ ...input, contexts: store.contexts() })).includes('日本游'), 'display labels do not enter routing inputs')
  } finally { store.close() }
})

test('labels survive reopening, progress updates and catalog re-extraction', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-label-store-'))
  const path = join(root, 'contexts.db')
  let store = new ContextStore(path)
  try {
    const route = store.plan('new-topic', 'main', scope.gatewayKey, { action: 'CREATE', title: '日本旅行', label: '日本游', reason: 'fixture' })
    const id = route.decision.contextId!
    const worker = store.contexts()[0].workingSessionId
    store.updateState(id, '规划路线', worker, 1)
    store.updateSummary(id, '已有行程', worker, 2, 3)
    store.importTopics('source', undefined, [{ seq: 0, endSeq: 2, text: '', fingerprint: 'first' }],
      [{ contextId: id, title: '新的目录标题', summary: '目录摘要', entities: ['日本'], keywords: ['旅行'], lastState: '',
        turns: [0], groupId: null, groupTitle: '旅行', groupSummary: '' }])
    store.close()
    store = new ContextStore(path)
    assert.equal(store.contexts()[0].title, '日本旅行')
    assert.equal(store.contexts()[0].label, '日本游')
    assert.equal(labelOf(store, id), '日本游')
  } finally { store.close(); await rm(root, { recursive: true, force: true }) }
})

test('renaming clears the label, while editing other fields or submitting the same title keeps it', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic])
    store.editTopic('topic', { title: '日本旅行', summary: '整理行程' })
    assert.equal(labelOf(store), '日本游')
    store.editTopic('topic', { title: '东京路线' })
    assert.equal(store.contexts()[0].label, undefined)
    assert.equal(labelOf(store), '东京路线')
  } finally { store.close() }
})

test('a branch with its own title does not inherit the source label', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic])
    const id = store.branchTopic('topic', '东京路线', 'branch-worker')
    assert.equal(labelOf(store, id), '东京路线')
    assert.equal(labelOf(store), '日本游')
  } finally { store.close() }
})

test('merging keeps the target label and unmerging restores the source label', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic, { ...topic, id: 'target', title: '东京路线', label: '东京游' }])
    store.mergeTopics('topic', 'target')
    assert.equal(labelOf(store, 'target'), '东京游')
    assert.equal(labelOf(store), undefined)
    store.unmergeTopic('topic')
    assert.equal(labelOf(store), '日本游')
    assert.equal(labelOf(store, 'target'), '东京游')
  } finally { store.close() }
})

test('a reason, compact decoding, and an empty dialogue cannot change the destination or infer independence', () => {
  const row = { action: 'CREATE', title: topic.title }
  for (const text of ['继续日本旅行路线', '新的计划请从头做日本旅行']) {
    for (const dialogue of [undefined, []]) for (const response of [row, { ...row, reason: 'match' }, expandDecision(row, new Map())]) {
      const decision = validateRoutingDecision(response, { text, contexts: [topic], dialogue })
      assert.equal(decision.action, text.startsWith('继续') ? 'MOUNT' : 'CREATE')
      assert.equal(decision.historyIndependent, undefined)
    }
  }
})

test('a copied request remains a local title even when compacted, normalized, or missing its identifier', () => {
  for (const [text, heading] of [
    ['Garantie constructeur', 'GARANTIE constructeur'],
    ['Titre sensible', 'Titre sensible, notes privées'],
    ['Reclamación AB-506 en curso. Quiero tramitarla.', 'Reclamación en curso'],
    ['Ich benötige eine vertrauliche Stellungnahme zu diesem Verfahren.', 'Ich benötige eine vertrauliche Stellungnahme zu diesem Verfahren.'],
  ]) {
    const decision = validateRoutingDecision({ ...create, title: heading, hold: true }, { ...input, text })
    assert.equal(decision.localTitle, true)
    const store = new ContextStore(':memory:')
    try {
      const id = store.plan('m', 'main', scope.gatewayKey, decision).decision.contextId!
      const view = () => routingPayload({ text: '電車の時刻は？', contexts: store.contexts() }).contexts[0].title
      assert.equal(store.contexts()[0].title, decision.title)
      assert.equal(view(), '…')
      assert.equal(store.mergeVetTopics([id])[0].title, '…'.normalize('NFKC'))
      store.editTopic(id, { title: 'Papier' })
      assert.equal(view(), 'Papier')
    } finally { store.close() }
  }
})

test('a verbose classifier subject stays identifiable without exposing long local titles or display labels', () => {
  const long = 'Restauración de la biblioteca municipal del centro de la ciudad'
  const request = { ...input, text: '¿Cómo arreglamos la biblioteca?' }
  const decision = validateRoutingDecision({ ...create, title: long }, request)
  assert.equal(decision.action, 'CREATE')
  assert.equal(decision.title, 'Restauración de la biblioteca')
  const next = { ...input, text: 'Can we make it accessible?', contexts: [
    { ...topic, id: 'generated', title: decision.title! }, { ...topic, id: 'imported', title: long },
    { ...topic, id: 'private', title: decision.title! },
  ], maskedTopics: new Set(['private']) }
  assert.deepEqual(routingPayload(next).contexts.map(c => c.title), [decision.title, '…', '…'])
  const title = validateRoutingDecision({ ...create, title: 'Ремонт здания AB-98765 с осмотром крыши нового корпуса' }, request).title!
  assert.match(title, /Ремонт здания/u)
  assert.doesNotMatch(title, /98765|\ufffd/u)
})

test('a long generated heading cannot force a retry, match an old topic by prefix or discard a hold', () => {
  const decision = validateRoutingDecision({ ...create, title: topic.title + '詳細'.repeat(100), hold: true },
    { text: '日本旅行', contexts: [topic] })
  assert.equal(decision.action, 'CREATE')
  assert.equal(decision.title, 'New topic')
  assert.ok(decision.turn?.hold)
  assert.equal(decision.historyIndependent, true)
})

test('a same-title new request has its own label and an explicit return keeps the original label', () => {
  const decision = validateRoutingDecision({ ...create, label: '新短名' }, { ...input, contexts: [topic] })
  assert.equal(decision.action, 'CREATE')
  assert.equal(decision.title, '日本旅行 (2)')
  assert.equal(decision.label, '新短名')
  const resume = validateRoutingDecision({ ...create, label: '不应改名' }, { ...input, text: '继续日本旅行路线', contexts: [topic] })
  assert.equal(resume.action, 'MOUNT')
  assert.equal(resume.label, undefined)
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic])
    const created = store.plan('new', 'main', scope.gatewayKey, decision)
    assert.notEqual(created.decision.contextId, topic.id)
    assert.equal(labelOf(store, created.decision.contextId!), '新短名')
    store.plan('existing', 'main', scope.gatewayKey, resume)
    assert.equal(labelOf(store), '日本游')
  } finally { store.close() }
})

for (const variant of ['none', 'compact'] as const) {
  for (const independent of [false, true])
  for (const returned of ['日本游', '日本旅行规划', undefined]) test(`${variant} gateway takes the final label without extra calls (independent=${independent}): ${returned}`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'theone-label-gateway-'))
    const model = new FixtureModel()
    let classifications = 0
    model.behavior = async function* (options) {
      if (options.system?.startsWith(ROUTING_PROMPT.split('\n')[0])) {
        classifications++
        yield* textResponse(JSON.stringify({ ...create, historyIndependent: independent, label: !independent && classifications === 1 ? '出行' : returned }))
      } else yield* textResponse('行程已整理')
    }
    const app = await harness(root, model, { routerMode: 'llm', theoneConfig: { routingVariant: variant } })
    try {
      const result = await ask(app.gateway, '帮我规划日本旅行路线')
      const store = app.ctx.theone.store, route = store.route(result.input.id)!
      assert.equal(result.end?.data.reason.kind, 'completed')
      assert.equal(route.decision.action, 'CREATE')
      assert.equal(labelOf(store, route.decision.contextId), returned === '日本游' ? '日本游' : '日本旅行')
      const expected = independent ? 1 : 2
      assert.equal(classifications, expected)
      assert.equal(model.requests.length, expected + 1, 'only the classification and the worker')
      assert.equal(store.routeReceipt(result.input.id)?.calls, expected)
    } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
  })
}

for (const mode of ['rules', 'failure'] as const) test(`${mode} bypasses classification on an explicit new topic`, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-label-fallback-'))
  const model = new FixtureModel()
  let classifications = 0
  model.behavior = async function* (options) {
    if (options.system?.startsWith(ROUTING_PROMPT)) {
      classifications++
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'FIXTURE_FAILURE', message: 'unavailable', status: 401 } } }
    } else yield* textResponse('行程已整理')
  }
  const app = await harness(root, model, { routerMode: mode === 'rules' ? 'rules' : 'llm' })
  try {
    const result = await ask(app.gateway, '新话题：日本旅行')
    const store = app.ctx.theone.store, route = store.route(result.input.id)!
    assert.equal(result.end?.data.reason.kind, 'completed')
    assert.equal(route.decision.action, 'CREATE')
    assert.equal(store.contexts().find(row => row.id === route.decision.contextId)?.label, undefined)
    assert.equal(labelOf(store, route.decision.contextId), '日本旅行')
    assert.equal(classifications, 0)
    assert.equal(model.requests.length, 1)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('a spoken correction creates a topic with the classifier label', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-label-correction-'))
  const model = new FixtureModel()
  let classifications = 0
  model.behavior = async function* (options) {
    if (options.system?.startsWith(ROUTING_PROMPT)) {
      classifications++
      yield* textResponse(JSON.stringify(classifications === 1
        ? { action: 'EXISTING', contextId: 'ctx_qwen_9070xt', reason: 'fixture' }
        : { ...create, label: '日本游' }))
    } else if (options.system?.includes('从用户的更正中学习')) yield* textResponse('[]')
    else yield* textResponse('行程已整理')
  }
  const app = await harness(root, model, { routerMode: 'llm' })
  try {
    const first = await ask(app.gateway, input.text)
    const fixed = await ask(app.gateway, '分错了')
    const store = app.ctx.theone.store, route = store.route(fixed.input.id)!
    assert.equal(fixed.end?.data.reason.kind, 'completed')
    assert.equal(route.decision.action, 'CREATE')
    assert.equal(route.decision.correctionOf, first.input.id)
    assert.equal(labelOf(store, route.decision.contextId), '日本游')
    assert.equal(classifications, 2, 'one original classification and one correction classification')
    assert.equal(store.routeReceipt(fixed.input.id)?.calls, 1)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('a generated title and display label cannot invent a stay longer than the supplied dates', () => {
  const proposal = { ...create, title: '规划大理五天行程预算', label: '五天游' }
  const result = validateRoutingDecision(proposal, { ...input, text:'5 月 12 到 15 日去大理，预算六千。' })
  assert.equal(result.title, '规划大理行程预算')
  assert.doesNotMatch(result.label ?? '', /五天/)
  assert.equal(validateRoutingDecision(proposal, { ...input, text:'大理五天怎么玩？' }).title, proposal.title)
  assert.equal(validateRoutingDecision({ ...create, title:'Dali 5-day trip' }, { ...input, text:'Plan Dali for May 12–15' }).title, 'Dali trip')
})

test('shared words never stand in for the subject of an opaque topic', () => {
  const title = 'Independent piano workshop'
  const context = { ...topic, title, keywords: ['piano'] }
  for (const mask of [false, true]) {
    const item = routingPayload({ text: 'Piano cables', contexts: [{ ...context, ...(!mask ? { localTitle: true as const } : {}) }],
      ...(mask ? { maskedTopics: new Set([topic.id]) } : {}) }).contexts[0]
    assert.equal(item.title, '…')
    assert.ok(item.keywords.some(s => s.toLowerCase() === 'piano'))
    assert.doesNotMatch(JSON.stringify(item), /workshop/)
  }
})
