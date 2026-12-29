import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ToolCallId, createUserMessage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { describeStep, resumeNote, topicTurn } from '../src/lifecycle.ts'
import { harness, ask, textResponse, FixtureModel } from './harness.ts'

const user = (id: string, text: string, seq: number) => ({ type: 'user/message', seq, data: { id, source: { kind: 'user' }, content: [{ type: 'text', text }] } })
const said = (text: string, seq: number) => ({ type: 'assistant/message', seq, data: { message: { content: [{ type: 'text', text }] } } })
const call = (name: string, args: unknown, seq: number) => ({ type: 'tool/call', seq, data: { name, arguments: JSON.stringify(args) } })
const end = (kind: string, seq: number) => ({ type: 'turn/end', seq, data: { reason: { kind } } })

test('a topic turn is read back from its session: finished or not, its reply, and the steps that may have changed something', () => {
  const events = [
    user('m1', '改一下 readme', 1), said('我先看看', 2), call('read', { file_path: 'README.md' }, 3), call('edit', { file_path: 'README.md', old_string: 'a', new_string: 'b' }, 4),
    call('bash', { command: 'npm   test' }, 5), said('改好了，测试通过', 6), end('completed', 7),
    user('m2', '再写一个 CHANGELOG', 8), call('write', { file_path: 'CHANGELOG.md', content: 'x' }, 9),
  ]
  assert.deepEqual(topicTurn(events, 'm1'), { found: true, request: '改一下 readme', completed: true, reply: '改好了，测试通过',
    changes: ['修改 README.md', '运行 npm test'], startSeq: 1, endSeq: 7 })
  // Cut off mid-way: no end, the change it had made is still listed.
  assert.deepEqual(topicTurn(events, 'm2'), { found: true, request: '再写一个 CHANGELOG', completed: false, reply: '', changes: ['写入 CHANGELOG.md'], startSeq: 8, endSeq: 9 })
  // Batched under another id: found by its words.
  assert.equal(topicTurn(events, 'other', '再写一个 CHANGELOG').found, true)
  assert.equal(topicTurn(events, 'missing').found, false)
  assert.equal(describeStep('send_message', '{"to":"x"}'), '调用 send_message')
  assert.match(resumeNote(topicTurn(events, 'm2')), /DSH 重启打断了你：「再写一个 CHANGELOG」[\s\S]*写入 CHANGELOG\.md[\s\S]*先检查现状/)
})

/** A topic with a live worker, and a message the topic received before a "restart". */
async function started(name: string, model = new FixtureModel()) {
  const root = await mkdtemp(join(tmpdir(), `theone-lifecycle-${name}-`))
  model.behavior ??= async function* () { yield* textResponse('好的') }
  const app = await harness(root, model)
  await ask(app.gateway, 'Qwen 那个')
  const store = app.ctx.theone.store
  const context = store.contexts().find(item => item.id === 'ctx_qwen_9070xt')!
  const worker = app.ctx.agents.get(SessionId(context.workingSessionId))!
  /** What a background start leaves behind when DSH stops before main chat shows it. */
  const restart = (messageId: string) => {
    store.plan(messageId, app.gateway.id, 'test-gateway', { action: 'KEEP', contextId: context.id, reason: 'test' }, false)
    store.claim(messageId)
    store.startTopicRun(messageId, context.id, context.workingSessionId)
    store.interruptTopicRuns()
  }
  const lastReply = () => {
    const reply = app.gateway.session.snapshotEvents().findLast(event => event.type === 'assistant/message')
    return reply?.type === 'assistant/message' ? reply.data.message.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('') : ''
  }
  return { app, store, context, worker, restart, lastReply, close: async () => { await app.close(); await rm(root, { recursive: true, force: true }) } }
}

test('work a topic finished before a restart is shown as it was given, not redone and not called interrupted', { timeout: 30000 }, async () => {
  const model = new FixtureModel()
  model.behavior = async function* () { yield* textResponse('Qwen 已经配好了：显存 16G 够用') }
  const t = await started('finished', model)
  try {
    const message = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Qwen 配置检查一下' }] })
    // The topic answered in the background; then DSH stopped before main chat got to it.
    t.worker.followup(message)
    await t.worker.whenIdle()
    t.restart(message.id)
    const calls = model.requests.length
    t.app.gateway.followup(message)
    await t.app.gateway.whenIdle()
    assert.equal(model.requests.length, calls, 'nothing is redone')
    assert.equal(t.lastReply(), `DSH 重启前「${t.context.title}」已经做完了这条：\n\nQwen 已经配好了：显存 16G 够用`)
    assert.equal(t.store.topicRun(message.id)?.outcome, 'completed')
    assert.equal(t.store.route(message.id)?.status, 'completed')
  } finally { await t.close() }
})

test('work cut off mid-way lists what it had done; "continue" tells the topic once to check before carrying on', { timeout: 30000 }, async () => {
  const model = new FixtureModel()
  let step = 0
  const t = await started('cut', model)
  try {
    let entered!: () => void
    const inTool = new Promise<void>(resolve => { entered = resolve })
    t.app.ctx.tools.register(defineTool({ name: 'edit', description: 'Edit a file', parameters: { file_path: { type: 'string', required: true } },
      output: { schema: { type: 'string' }, render: (_args, value: string) => [{ type: 'text', text: value }] },
      execute: async (_args, exec) => { entered(); await new Promise((_resolve, reject) => exec.signal.addEventListener('abort', () => reject(exec.signal.reason))); return 'never' } }))
    model.behavior = async function* () {
      if (step++ === 0) {
        const id = ToolCallId('edit-1')
        yield { type: 'block-start', index: 0, blockType: 'tool-call' }
        yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: 'edit', arguments: '{"file_path":"config/qwen.yaml"}' } }
        yield { type: 'finish', reason: { kind: 'tool-calls' } }
      } else yield* textResponse('接着做完了')
    }
    const message = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '把 Qwen 的配置改成 16G' }] })
    t.worker.followup(message)
    await inTool
    // DSH stops while the topic is in the middle of editing.
    t.worker.cancel({ kind: 'user' })
    await t.worker.whenIdle()
    t.restart(message.id)
    t.app.gateway.followup(message)
    await t.app.gateway.whenIdle()
    const notice = t.lastReply()
    assert.match(notice, /DSH 重启打断了.*的工作。已完成以下步骤。\n- 修改 config\/qwen\.yaml\n\n没有自动重做。下次处理这件事时会先检查现状。/)
    assert.doesNotMatch(notice, /说「继续」/)
    assert.equal(t.store.topicRun(message.id)?.outcome, 'interrupted')
    // "Continue" goes to that topic, which is told what it had done.
    await ask(t.app.gateway, '继续')
    const briefing = (request: (typeof model.requests)[number]) => request.messages.map(item => 'content' in item && Array.isArray(item.content)
      ? item.content.map(block => block.type === 'text' ? block.text : '').join('') : '').join('\n')
    const resumed = briefing(model.requests.at(-1)!)
    assert.match(resumed, /上次的这条消息做到一半时，DSH 重启打断了你：「把 Qwen 的配置改成 16G」/)
    assert.match(resumed, /修改 config\/qwen\.yaml/)
    // Only once.
    const offset = t.worker.session.snapshotEvents().length
    await ask(t.app.gateway, 'Qwen 还有别的要改吗')
    const text = t.worker.session.snapshotEvents().slice(offset).flatMap(event =>
      event.type === 'user/message' && event.data.source.kind === 'theone-context'
        ? event.data.content.flatMap(block => block.type === 'text' ? [block.text] : []) : []).join('\n')
    assert.equal(text.includes('重启打断了你'), false)
  } finally { await t.close() }
})

test('after "wrong topic", the wrong topic leaves that turn out of its history, is told once, and what it changed is listed', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-misroute-'))
  const model = new FixtureModel()
  let calls = 0
  model.behavior = async function* () {
    if (calls++ === 0) {
      const id = ToolCallId('edit-wrong')
      yield { type: 'block-start', index: 0, blockType: 'tool-call' }
      yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: 'edit', arguments: '{"file_path":"config/qwen.yaml"}' } }
      yield { type: 'finish', reason: { kind: 'tool-calls' } }
    } else yield* textResponse('好的')
  }
  const app = await harness(root, model)
  try {
    app.ctx.theone.store.rememberGateway('test-gateway', app.gateway.id)
    app.ctx.tools.register(defineTool({ name: 'edit', description: 'Edit a file', parameters: { file_path: { type: 'string', required: true } },
      output: { schema: { type: 'string' }, render: (_args, value: string) => [{ type: 'text', text: value }] }, execute: async () => 'edited' }))
    const store = app.ctx.theone.store
    const first = await ask(app.gateway, 'Qwen 的显存设置调低')
    assert.ok((await app.ctx.theone.searchHistory('ctx_qwen_9070xt', '显存设置调低')).length > 0, 'found before the correction')
    await ask(app.gateway, '分错了，是论文的')
    const deadline = Date.now() + 5000
    while (!store.misroutes('ctx_qwen_9070xt').length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    const thesis = store.contexts().find(item => item.id === 'ctx_thesis')!
    assert.deepEqual(store.misroutes('ctx_qwen_9070xt'), [{ messageId: first.input.id, movedTo: thesis.title, request: 'Qwen 的显存设置调低' }])
    // Main chat says what that turn already changed; nothing is undone.
    await app.gateway.whenIdle()
    const notes = app.gateway.session.snapshotEvents().filter(event => event.type === 'user/message' && event.data.source.kind === 'theone-note')
    const note = notes.at(-1)
    assert.ok(note?.type === 'user/message')
    assert.match(note.data.content.map(block => block.type === 'text' ? block.text : '').join(''), /已经做过：\n- 修改 config\/qwen\.yaml\n\n这些改动没有自动撤销/)
    // Its history no longer offers that turn.
    assert.equal((await app.ctx.theone.searchHistory('ctx_qwen_9070xt', '显存设置调低')).length, 0)
    // The next time it works it is told, once.
    const worker = app.ctx.agents.get(SessionId(store.contexts().find(item => item.id === 'ctx_qwen_9070xt')!.workingSessionId))!
    const textSince = (offset: number) => worker.session.snapshotEvents().slice(offset).flatMap(event =>
      event.type === 'user/message' && event.data.source.kind === 'theone-context'
        ? event.data.content.flatMap(block => block.type === 'text' ? [block.text] : []) : []).join('\n')
    let offset = worker.session.snapshotEvents().length
    await ask(app.gateway, 'Qwen 换个问题，驱动版本多少')
    assert.match(textSince(offset), /已经转到其他话题/)
    assert.ok(!textSince(offset).includes(thesis.title), 'the destination can have a private title')
    assert.ok(!textSince(offset).includes('Qwen 的显存设置调低'), 'the notice must not reintroduce the excluded request')
    assert.deepEqual(store.misrouteEffects(first.input.id), [{ contextId: 'ctx_qwen_9070xt', changes: ['修改 config/qwen.yaml'] }])
    offset = worker.session.snapshotEvents().length
    await ask(app.gateway, 'Qwen 还有一个问题')
    assert.equal(textSince(offset).includes('分错了'), false)
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('an edit notice preserves the actual filename even under a long workspace prefix', () => {
  const events = [user('long', 'edit', 1), call('edit', { file_path: '/long/'.repeat(25) + 'bookshop/home.txt' }, 2), end('completed', 3)]
  assert.match(topicTurn(events, 'long').changes[0], /bookshop\/home\.txt$/)
})
