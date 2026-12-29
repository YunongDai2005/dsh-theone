import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createUserMessage, ToolCallId, type UserMessage } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import UserQuestions from '@deepseek-ai/dsh-user-questions'
import { attachmentTypes, detailMatcher, fragmentDistance, omittedMatch, publicTurns, replyShape, readTurnNote } from '../src/dialogue.ts'
import { routingPayload, validateRoutingDecision, ROUTING_PROMPT, type RoutingPayload } from '../src/llm-router.ts'
import { settleUnclear } from '../src/routing-policy.ts'
import { ContextStore } from '../src/store.ts'
import { RoutingBindings, type BindingReference } from '../src/routing-bindings.ts'
import { harness, ask, FixtureModel, textResponse } from './harness.ts'

const contexts = ['north', 'south'].map(id => ({ id, title: id, keywords: [], entities: [], summary: '', lastState: '' }))
const file = (name: string) => createUserMessage({ source: { kind: 'user' }, content: [
  { type: 'file', attachment: { attachmentId: 'att_' + randomUUID(), name, bytes: 12 } },
] } as never) as UserMessage
const say = (text: string) => createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] })
const table = '| fruit | secret | unit |\n|:---|---:|---|\n| figs | opaque | crates |'
const list = '1. privé\n2. fermé\n3. fini'

test('identical follow-ups can see which answer has a column without observing any cell', () => {
  const view = (a: string, b: string) => routingPayload({ text: 'Quita la última columna.', currentId: 'south', contexts,
    dialogue: [{ topicId: 'south', ...replyShape(b) }, { topicId: 'north', ...replyShape(a) }] })
  const left = view(table, list), right = view(list, table)
  assert.deepEqual(left.contexts.map(c => [c.id, c.recency, c.columns, c.items]),
    [['north', 2, 3, undefined], ['south', 1, undefined, 3]])
  assert.notDeepEqual(left, right)
  assert.deepEqual(left.recent, [])
  assert.doesNotMatch(JSON.stringify(left), /figs|opaque|privé|fermé|crates/)
  assert.deepEqual(replyShape('## Notes\n~~~\n' + table + '\n- misleading\n~~~\n- topic'), { headings: 1, items: 1, codeBlocks: 1 })
})

test('only offered, unmasked positions survive. Hints cannot supply a path, a quoted request or a raw file name', () => {
  const tasks = publicTurns([
    { topicId: 'outside', awaitingFile: true },
    { topicId: 'north', awaitingFile: true },
    { topicId: 'south', items: -3, columns: 2.7, codeBlocks: Infinity },
    { topicId: 'south', awaitingFile: true },
  ], new Set(['north', 'south']), new Set(['north']))
  assert.deepEqual(tasks, [{ topicId: 'south' }])
  assert.deepEqual(attachmentTypes([file('private-lab.xlsx'), file('résumé.XLSX'), file('no-extension')]), ['xlsx', 'file'])
  const probe = routingPayload({ contexts, text: '', files: ['xlsx', 'not/a/path.md'], dialogue: tasks })
  assert.deepEqual(probe.files, ['xlsx'])
  assert.deepEqual(attachmentTypes([file('분석.자료')]), ['file'])
  assert.equal(routingPayload({ contexts, text: '  ', files: ['file'] }).text, '')
  assert.throws(() => routingPayload({ contexts, text: '', files: ['/secret.pdf'] }))
  assert.throws(() => routingPayload({ contexts, text: '  ' }))
  assert.deepEqual(readTurnNote({ aim: 'hello', fragment: true, holdRunning: true }, false, false), {})
  assert.deepEqual(readTurnNote({ aim: 'نسخة موجزة', hold: 'false', holdRunning: true }, true, true),
    { turn: { holdRunning: true } })
})

test('two identically structured answers can be distinguished without transmitting either answer or narrowing choices', () => {
  const text = '¿Y el que iba con NíVAL?'
  const samples = detailMatcher(text)
  const match = (answer: string) => samples(answer, 'reply').shared
  const topics = [...contexts, { ...contexts[0], id: 'third', title: 'Níval' }]
  const view = (answers: string[]) => routingPayload({ text, currentId: 'south', contexts: topics,
    dialogue: answers.map((answer, i) => ({ topicId: contexts[i].id, ...replyShape(answer), inReply: match(answer) })) })
  const replies = ['1. NÍval\n2. Jaspe', '1. Flor\n2. Aliso']
  const left = view(replies), right = view(replies.reverse())
  assert.notDeepEqual(left, right)
  assert.deepEqual(left.contexts.map(c => c.id).sort(), ['north', 'south', 'third'])
  assert.deepEqual(left.contexts.map(c => [c.id, c.items, c.inReply]),
    [['north', 2, ['NíVAL']], ['south', 2, undefined], ['third', undefined, undefined]])
  assert.doesNotMatch(JSON.stringify([left, right]), /Jaspe|Flor|Aliso|NÍval/)
  assert.deepEqual(match('prenÍval nÍval'), ['NíVAL'])
  assert.equal(match('prenÍval'), undefined)
  assert.deepEqual(detailMatcher('기차역')('기차역', 'reply').shared, ['기차역'])
  assert.equal(detailMatcher('ada@example.org /users/private/archive')('private archive ada example org', 'request').shared, undefined)
  const claims = [{ topicId: 'north', inReply: ['past only', 'NíVAL'] }, { topicId: 'south', inRequest: ['NíVAL'] }]
  assert.deepEqual(publicTurns(claims, new Set(['north', 'south']), new Set(['south']), text), [{ topicId: 'north', inReply: ['NíVAL'] }])
})

test('request comparisons keep both matching words and new words, in the spelling of the current turn', () => {
  for (const word of ['Жёлтый', 'θάλασσα', 'رحلة', '金', '5', 'Café']) {
    const text = 'Label the carton ' + word
    const match = detailMatcher(text)
    const earlier = 'Label the carton ' + randomUUID()
    const same = match(text, 'request')
    const changed = match(earlier, 'request')
    assert.deepEqual(changed.different, [word])
    assert.deepEqual(same.different, undefined)
    assert.deepEqual(match(earlier, 'reply'), { shared: changed.shared })
    const dialogue = [{ topicId: 'north', inRequest: changed.shared, unmatched: changed.different }]
    const payload = routingPayload({ text, contexts, dialogue })
    const hint = payload.contexts.find(t => t.id === 'north')!
    assert.deepEqual(hint.unmatched, [word])
    assert.ok(hint.inRequest?.length)
    assert.ok([...hint.unmatched!, ...hint.inRequest!].every(v => text.includes(v)))
    assert.equal(JSON.stringify(payload).includes(earlier.slice(-18)), false)
    assert.deepEqual(publicTurns(dialogue, new Set(['north']), new Set(['north']), text), [])
  }
})

test('unmatched samples cannot introduce old content, credentials, file paths or an unbounded word list', () => {
  const compare = detailMatcher('Gelar kalender /home/case/test.ini test@example.org untuk pasar.')
  const prior = 'Gelar kalender untuk kantor.'
  assert.deepEqual(compare(prior, 'request').different, ['pasar'])
  assert.deepEqual(compare('No overlap', 'request'), {})
  const many = detailMatcher('Shared alpha bravo charlie delta echo foxtrot')('Shared', 'request')
  assert.equal(many.different?.length, 4)
  const offered = new Set(['south'])
  const text = 'Shared ok /a/path'
  const extra = { topicId: 'south', unmatched: ['private', '/a/path', 'ok'] }
  assert.deepEqual(publicTurns([extra], offered, undefined, text), [{ topicId: 'south' }])
  const result = publicTurns([{ ...extra, inRequest: ['Shared'] }], offered, undefined, text)
  assert.deepEqual(result, [{ topicId: 'south', inRequest: ['Shared'], unmatched: ['ok'] }])
})

test('restrictions and missing antecedents work without activity labels, even on an empty dialogue', () => {
  const input = { contexts, currentId: 'south', text: 'Attends.' }
  for (const reason of [undefined, 'match']) {
    const decision = validateRoutingDecision({ action: 'EXISTING', contextId: 'south', hold: true, reason }, input)
    assert.deepEqual(decision.turn, { hold: true })
    const missing = validateRoutingDecision({ action: 'CLARIFY', question: 'Lequel ?', missingHistory: true, reason }, input)
    assert.equal(settleUnclear(missing, input.text, contexts, input.currentId).action, 'CLARIFY')
  }
})

test('an unoffered clue or a request without usable terms cannot be treated as a proven retrieval miss', () => {
  const topics = [{ ...contexts[0], title: 'ऑर्किड' }, { ...contexts[1], keywords: ['معرض'] }]
  const offered = new Set(['north'])
  assert.equal(omittedMatch('معرض', topics, offered), true)
  assert.equal(omittedMatch('Explain the tides', [{ ...contexts[1], title: 'Visit the coast' }], new Set()), false)
  const unseen = { ...contexts[1], title: 'Wind', summary: 'Registro de turbina', lastState: 'Informe de revisión' }
  assert.equal(omittedMatch('La turbina necesita revisión', [unseen], new Set()), true)
  assert.equal(omittedMatch('De otro lugar', [unseen], new Set()), false)
  assert.equal(omittedMatch('…', topics, offered), true)
  assert.equal(omittedMatch('étincelle', topics, offered), false)
  assert.equal(omittedMatch('معرض', topics, new Set(['north', 'south'])), false)
})

test('uncertainty only carries restrictions forward, never an inferred task or file promise', () => {
  const input = { contexts, text: 'Подожди.', running: { topicId: 'north', request: '', progress: '' } }
  const unclear = validateRoutingDecision({ action: 'CLARIFY', question: 'Что?', candidateIds: ['north', 'south'],
    aim: 'уточнить', awaitingFile: true, hold: true, holdRunning: true }, input)
  assert.deepEqual(unclear.turn, { hold: true, holdRunning: true })
  assert.deepEqual(settleUnclear(unclear, input.text, contexts, 'north').turn, { hold: true })
})

test('the model can express a dependency in any script. An amendment only selects the owner, never imports rival facts', () => {
  const input = { contexts, text: '그건 빼고.', dialogue: [{ topicId: 'south', items: 4 }] }
  const create = validateRoutingDecision({ action: 'CREATE', title: '초안', aim: '문서 작성', historyIndependent: false }, input)
  assert.equal(create.historyIndependent, false)
  const repair = validateRoutingDecision({ action: 'EXISTING', contextId: 'south', fragment: true, aim: '제외 항목 수정', relatedIds: ['north'] }, input)
  assert.equal(repair.turn?.fragment, true)
  assert.equal(repair.relatedIds, undefined)
  assert.throws(() => validateRoutingDecision({ action: 'EXISTING', contextId: 'unknown', aim: '문서 수정' }, input))
})

test('invalid, cross-session, superseded and background records cannot stand in for the latest visible reply', () => {
  const db = new RoutingBindings(':memory:', 'one', sources => sources.every(s => s.revision === 1))
  const topics = new Set(['a', 'b'])
  const add = (id: string, topicId: string, options: Partial<BindingReference> = {}) => db.record({ id, topicId, sessionId: 'visible',
    kind: 'reply', source: 'foreground', sources: [{ messageId: id, contextId: topicId, revision: 1 }], ...options })
  try {
    add('reply-a', 'a')
    add('reply-b', 'b', { source: 'background' })
    assert.deepEqual(db.recentReplies(topics, 'visible').map(r => r.topicId), ['a'])
    assert.deepEqual(db.recentReplies(topics, 'different'), [])
    db.clearForeground()
    add('second', 'b')
    assert.deepEqual(db.recentReplies(topics, 'visible').map(r => r.id), ['second'])
    add('invalid', 'a', { sources: [{ messageId: 'x', contextId: 'a', revision: 0 }] })
    assert.deepEqual(db.recentReplies(topics, 'visible'), [])
    add('collision', 'a')
    add('collision', 'b')
    assert.deepEqual(db.recentReplies(topics, 'visible'), [])
  } finally { db.close() }
})

// Deterministic transport contracts, not evaluations of model behaviour.
async function sandbox(historyCatalog = false) {
  const root = await mkdtemp(join(tmpdir(), 'theone-turns-'))
  const descriptorPath = join(root, 'topics.json')
  await writeFile(descriptorPath, '[]')
  const model = new FixtureModel()
  const app = await harness(root, model, { descriptorPath, routerMode: 'llm', historyCatalog })
  return { ...app, model, store: app.ctx.theone.store, dispose: async () => { await app.close(); await rm(root, { recursive: true, force: true }) } }
}
const newTask = (title: string, aim: string, awaitingFile = false) => ({ action: 'CREATE', title, historyIndependent: true, aim, awaitingFile })

test('correcting the destination of a read-only request cannot grant a first edit', async () => {
  const app = await sandbox()
  let writes = 0, workers = 0
  try {
    app.store.seed(contexts)
    app.ctx.tools.register(defineTool({ name: 'edit', description: 'Edit test file', parameters: { file_path: { type: 'string', required: true } },
      output: { schema: { type: 'string' }, render: (_args, value: string) => [{ type: 'text', text: value }] },
      execute: async () => { writes++; return 'ok' } }))
    app.model.behavior = async function* (request) {
      if (request.system?.startsWith(ROUTING_PROMPT)) {
        yield* textResponse(JSON.stringify({ action: 'EXISTING', contextId: 'north', hold: true }))
      } else if (++workers === 2) {
        yield { type: 'block-start', index: 0, blockType: 'tool-call' }
        yield { type: 'block-end', index: 0, block: { type: 'tool-call', id: ToolCallId('correction'), name: 'edit', arguments: '{"file_path":"notice.md"}' } }
        yield { type: 'finish', reason: { kind: 'tool-calls' } }
      } else yield* textResponse('OK')
    }
    const first = await ask(app.gateway, 'Review the draft of notice.md without changing the file.')
    assert.equal(app.store.route(first.input.id)?.decision.turn?.hold, true)
    const second = await ask(app.gateway, 'I meant south.')
    const move = app.store.route(second.input.id)?.decision
    assert.equal(move?.contextId, 'south')
    assert.equal(move?.correctionOf, first.input.id)
    assert.ok(workers >= 2)
    assert.equal(writes, 0)
    assert.equal(move?.turn?.hold, true)
  } finally { await app.dispose() }
})

for (const aim of ['Spiegare le maree', 'Spiegare le maree in 2 frasi']) test('one independent judgment can end the search even if the hint is discarded: ' + aim, async () => {
  const app = await sandbox(true)
  let calls = 0, offers = 0
  try {
    app.store.seed(Array.from({ length: 50 }, (_, i) => ({ ...contexts[0], id: 't' + i, title: 'Archive ' + i })))
    app.model.behavior = async function* (request) {
      if (!request.system?.startsWith(ROUTING_PROMPT)) { yield* textResponse('Sì.'); return }
      const payload: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      calls++
      offers = payload.contexts.length
      yield* textResponse(JSON.stringify(newTask('Maree', aim)))
    }
    const turn = await ask(app.gateway, 'Perché ci sono le maree?')
    const receipt = app.store.routeReceipt(turn.input.id)
    assert.ok(offers > 0 && offers <= 16)
    assert.deepEqual([calls, receipt?.calls, receipt?.trace?.recheck?.skipped], [1, 1, 'independent'])
    assert.equal(receipt?.trace?.review?.attempted, false)
    assert.equal(app.store.route(turn.input.id)?.decision.turn, undefined)
  } finally { await app.dispose() }
})

test('legacy file names remain local across upgrades, without hiding a subsequent user title', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'theone-file-'))
  const path = join(dir, 'state.db')
  const first = new ContextStore(path)
  const { decision } = first.plan('delivery', 'g', 'chat', { action: 'CREATE', title: 'Unpublished Map', reason: 'attachment-only' })
  const id = decision.contextId!
  first.close()
  // 0.5.0 and 0.6.0 stored identical creation decisions without the descriptor flag.
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(path)
  db.exec("UPDATE contexts SET descriptor = json_remove(descriptor, '$.localTitle')")
  db.close()
  const next = new ContextStore(path)
  const view = () => routingPayload({ text: 'Can we plan a trip?', contexts: next.contexts() }).contexts[0]
  try {
    assert.equal(view().title, '…')
    next.editTopic(id, { title: 'Atlas.pdf' })
    assert.equal(view().title, 'Atlas.pdf')
  } finally { next.close(); await rm(dir, { recursive: true, force: true }) }
})

test('a topic named after an uncaptioned file keeps that name off subsequent classifier requests', async () => {
  const app = await sandbox()
  const payloads: RoutingPayload[] = []
  app.model.behavior = async function* (request) {
    if (!request.system?.startsWith(ROUTING_PROMPT)) { yield* textResponse('OK'); return }
    payloads.push(JSON.parse((request.messages[0].content[0] as { text: string }).text))
    yield* textResponse(JSON.stringify(newTask('Viaggio', 'Pianificare la vacanza')))
  }
  try {
    const input = file('private-company-report.pdf')
    app.gateway.followup(input)
    await app.gateway.whenIdle()
    const id = app.store.route(input.id)!.decision.contextId!
    assert.equal(app.store.route(input.id)?.decision.turn?.hold, true)
    assert.equal(app.store.contexts().find(c => c.id === id)?.title, 'private-company-report.pdf')
    await ask(app.gateway, 'Dove posso andare in estate?')
    assert.equal(payloads.length, 1)
    assert.equal(payloads[0].contexts.find(c => c.id === id)?.title, '…')
    assert.doesNotMatch(JSON.stringify(payloads), /private-company|att_/)
    app.store.editTopic(id, { title: 'Bilancio' })
    assert.equal(routingPayload({ text: 'Mostra il secondo', contexts: app.store.contexts() }).contexts.find(c => c.id === id)?.title, 'Bilancio')
  } finally { await app.dispose() }
})

test('one classifier call per turn preserves an older result across a digression, with no worker text or extra summarizer', async () => {
  const app = await sandbox(), seen: RoutingPayload[] = []
  let target = '', workers = 0
  app.model.behavior = async function* (request) {
    if (!request.system?.startsWith(ROUTING_PROMPT)) {
      workers++
      yield* textResponse(workers === 1 ? table : list)
      return
    }
    const payload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
    seen.push(payload)
    yield* textResponse(JSON.stringify(!payload.contexts.length ? newTask('Vendimia', '') :
      seen.length === 2 ? newTask('Promenade', 'Idées de promenade') :
      { action: 'EXISTING', contextId: target, aim: '列の削除', fragment: true }))
  }
  try {
    const seed = await ask(app.gateway, 'Cosecha')
    target = app.store.route(seed.input.id)!.decision.contextId!
    const aside = await ask(app.gateway, 'Une promenade au bord du fleuve.')
    const edit = await ask(app.gateway, '右の列は要らない')
    assert.equal(seen.length, 3)
    assert.equal(workers, 3)
    assert.equal(app.store.routeReceipt(seed.input.id)?.calls, 1)
    assert.equal(seen[1].contexts[0].title, 'Vendimia')
    assert.doesNotMatch(JSON.stringify(seen.slice(1)), /Cosecha/)
    assert.doesNotMatch(JSON.stringify(seen[2].contexts), /Idées de promenade/)
    assert.equal(seen[2].contexts.find(item => item.id === target)?.columns, 3)
    assert.doesNotMatch(JSON.stringify(seen[2]), /privé|opaque|crates|fleuve/)
    assert.equal(app.store.route(edit.input.id)?.decision.contextId, target)
    assert.equal(app.store.routeReceipt(aside.input.id)?.calls, 1)
    assert.deepEqual(app.store.routeReceipt(edit.input.id)?.stateSources?.map(s => s.messageId), [seed.input.id])
  } finally { await app.dispose() }
})

for (const fragment of [true, false]) test('the field extractor cannot silently widen a fragment to include another topic, fragment=' + fragment, async () => {
  const app = await sandbox()
  let draft = '', travel = ''
  app.model.behavior = async function* (request) {
    if (!request.system?.startsWith(ROUTING_PROMPT)) { yield* textResponse('OK'); return }
    yield* textResponse(JSON.stringify(!travel ? newTask('出差', '记录出差日程') :
      { action: 'EXISTING', contextId: draft, fragment, relatedIds: [travel], aim: '准备通知' }))
  }
  try {
    const first = await ask(app.gateway, '论文通知')
    draft = app.store.route(first.input.id)!.decision.contextId!
    const other = await ask(app.gateway, '出差日期是 2028-07-14，费用 77149 元。')
    travel = app.store.route(other.input.id)!.decision.contextId!
    const last = await ask(app.gateway, '论文通知里用刚才的日期写一段。')
    const request = JSON.stringify(app.model.requests.at(-1)?.messages)
    assert.equal(app.store.route(last.input.id)?.decision.contextId, draft)
    assert.doesNotMatch(request, /77149/)
    assert.equal(request.includes('theone-links'), !fragment)
    assert.equal(request.includes('2028-07-14'), !fragment)
  } finally { await app.dispose() }
})

for (const answer of ['Nord', 'cancel']) test('two independent judgments agree on ambiguous visible results, object answer = ' + answer, async () => {
  const app = await sandbox()
  let calls = 0, workers = 0
  const choices: string[][] = [], ids: string[] = []
  try {
    await app.ctx.plugin(UserQuestions)
    app.ctx.on('user-questions/request', async (request, next) => {
      if (request.agent !== app.gateway) return next()
      choices.push(request.questions[0].options!.map(item => item.label))
      return { answers: [{ id: 'theone-route', selected: answer === 'cancel' ? [] : [answer] }] }
    })
    app.model.behavior = async function* (request) {
      if (!request.system?.startsWith(ROUTING_PROMPT)) { workers++; yield* textResponse(table); return }
      calls++
      yield* textResponse(JSON.stringify(calls === 1 ? newTask('Nord', '') : calls === 2 ? newTask('Sud', 'Créer une autre table') : {
        action: 'CLARIFY', question: 'Le tableau Nord ou Sud ?', aim: 'Choisir le tableau',
        candidateIds: calls === 3 ? ids : [...ids].reverse(),
      }))
    }
    for (const query of ['Nord', 'Et un autre tableau pour le sud.']) {
      const turn = await ask(app.gateway, query)
      ids.push(app.store.route(turn.input.id)!.decision.contextId!)
    }
    const last = await ask(app.gateway, 'Supprime la colonne de celui que je retiens.')
    assert.deepEqual(choices, [['Sud', 'Nord']])
    assert.equal(calls, 4)
    assert.equal(workers, answer === 'cancel' ? 2 : 3)
    const decision = app.store.route(last.input.id)!.decision
    assert.equal(decision.action, answer === 'cancel' ? 'CLARIFY' : 'SWAP')
    assert.equal(decision.contextId, answer === 'cancel' ? undefined : ids[0])
    assert.equal(decision.imports, undefined)
    if (answer !== 'cancel') {
      assert.equal(decision.relatedIds, undefined)
      assert.equal(app.store.routeReceipt(last.input.id)?.stateSources?.[0]?.contextId, ids[0])
    }
  } finally { await app.dispose() }
})

test('a promised file survives more than six interruptions and is only sent to its selected worker', async () => {
  const app = await sandbox()
  let pending = '', fileTask = '', workersWithFile = 0, fileCalls = 0
  const payloads: RoutingPayload[] = []
  app.model.behavior = async function* (request) {
    if (request.system?.startsWith(ROUTING_PROMPT)) {
      const payload: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      payloads.push(payload)
      const decision = payload.files ? (fileCalls++, { action: 'EXISTING', contextId: pending, aim: '資料の確認' })
        : !payload.contexts.length ? newTask('Improvisation', '')
        : payloads.length === 2 ? newTask('Révision', 'En attente du document', true) : newTask('Tåg ' + payloads.length, 'Järnvägsresa')
      yield* textResponse(JSON.stringify(decision))
      return
    }
    // Newer DSH projects a file into a handle in the worker request.
    if (JSON.stringify(request.messages).includes('sensitive-organisation.pdf')) {
      workersWithFile++
      for (const m of request.messages) if ('source' in m && m.source?.kind === 'theone-context') fileTask = m.source.contextId
    }
    yield* textResponse('OK')
  }
  try {
    await ask(app.gateway, 'Jazz')
    const promise = await ask(app.gateway, 'Je t’enverrai la maquette à relire.')
    pending = app.store.route(promise.input.id)!.decision.contextId!
    for (const city of ['Uppsala', 'Malmö', 'Oslo', 'Kiruna', 'Stockholm', 'Helsingborg', 'Göteborg'])
      await ask(app.gateway, 'När går tåget till ' + city + '?')
    assert.equal(payloads.at(-1)?.contexts.some(row => row.id === pending && !!row.recency), false)
    const input = file('sensitive-organisation.pdf')
    app.gateway.followup(input)
    await app.gateway.whenIdle()
    const delivery = app.store.route(input.id)!
    assert.equal(delivery.decision.contextId, pending)
    assert.equal(delivery.decision.turn?.hold, true)
    assert.deepEqual([workersWithFile, fileCalls, fileTask], [1, 1, pending])
    assert.deepEqual(payloads.at(-1)?.files, ['pdf'])
    assert.equal(payloads.at(-1)?.text, '')
    assert.equal(payloads.at(-1)?.contexts.find(row => row.id === pending)?.awaitingFile, true)
    assert.doesNotMatch(JSON.stringify(payloads.slice(2)), /sensitive-organisation|att_|maquette à relire/)
    assert.equal(app.store.routeReceipt(input.id)?.calls, 1)
  } finally { await app.dispose() }
})

for (const busy of [false, true]) test('an unmatched file gets an isolated worker' + (busy ? ' during a reply' : ''), { timeout: 15000 }, async () => {
  const app = await sandbox()
  const started = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  const classified = Promise.withResolvers<void>()
  const received: string[] = []
  const old = new Set<string>()
  const input = file('unrelated-invoice.pdf')
  let answer = 0, fileCalls = 0
  app.model.behavior = async function* (request) {
    if (request.system?.startsWith(ROUTING_PROMPT)) {
      const data: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      if (data.files) {
        fileCalls++
        assert.deepEqual(data.files, ['pdf'])
        assert.doesNotMatch(JSON.stringify(data), /unrelated-invoice/)
        yield* textResponse(JSON.stringify({ ...newTask('Suggested', '', true), relatedIds: [data.currentId] }))
        classified.resolve()
      } else yield* textResponse(JSON.stringify(newTask(data.contexts.length ? 'Postcard' : 'Schedule', '')))
      return
    }
    const content = JSON.stringify(request.messages)
    if (content.includes('unrelated-invoice.pdf')) received.push(content)
    if (++answer === 2 && busy) { started.resolve(); await release.promise }
    yield* textResponse('OK')
  }
  try {
    const first = await ask(app.gateway, 'Plan a picnic for Saturday.')
    old.add(app.store.route(first.input.id)!.decision.contextId!)
    const second = ask(app.gateway, 'Write a postcard to a distant friend.')
    if (busy) {
      await started.promise
      app.gateway.steer(input)
      await classified.promise
      release.resolve()
    } else {
      await second
      app.gateway.followup(input)
    }
    old.add(app.store.route((await second).input.id)!.decision.contextId!)
    await app.gateway.whenIdle()
    const decision = app.store.route(input.id)?.decision
    assert.equal(old.size, 2)
    assert.equal(fileCalls, 1)
    assert.equal(decision?.action, 'CREATE')
    assert.ok(decision.contextId && !old.has(decision.contextId))
    assert.equal(decision.relatedIds, undefined)
    assert.deepEqual(decision.turn, { hold: true })
    assert.equal(app.store.contexts().find(c => c.id === decision.contextId)?.localTitle, true)
    assert.equal(received.length, 1)
    assert.doesNotMatch(received[0], /Plan a picnic|Write a postcard/)
  } finally { release.resolve(); await app.dispose() }
})

test('a file with two indistinguishable recipients stays local until an object is identified', async () => {
  const app = await sandbox()
  let workers = 0, waits = 0
  const ids: string[] = []
  app.model.behavior = async function* (request) {
    if (!request.system?.startsWith(ROUTING_PROMPT)) { workers++; yield* textResponse('OK'); return }
    const payload: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
    if (payload.files) yield* textResponse(JSON.stringify({ action: 'CLARIFY', question: 'A ou B ?', candidateIds: ids, aim: 'Identifier le document' }))
    else yield* textResponse(JSON.stringify(newTask(++waits === 1 ? 'Report A' : 'Report B', 'Waiting for PDF', true)))
  }
  try {
    for (const text of ['I will supply a report.', 'Another account will also get a document.']) {
      const r = await ask(app.gateway, text)
      ids.push(app.store.route(r.input.id)!.decision.contextId!)
    }
    const input = file('opaque.pdf')
    app.gateway.followup(input)
    await app.gateway.whenIdle()
    assert.equal(app.store.route(input.id)?.decision.action, 'CLARIFY')
    assert.equal(workers, 2)
    assert.equal(waits, 2)
    assert.equal(app.store.current('test-gateway'), ids[1])
    assert.equal(app.store.routeReceipt(input.id)?.calls, 1)
    assert.ok(!app.model.requests.some(request => JSON.stringify(request.messages).includes('opaque.pdf')))
  } finally { await app.dispose() }
})

test('two interjections are classified in parallel and delivered in arrival order when the second finishes first', { timeout: 15000 }, async () => {
  const app = await sandbox()
  const started = Promise.withResolvers<void>(), worker = Promise.withResolvers<void>()
  const second = Promise.withResolvers<void>(), first = Promise.withResolvers<void>()
  const order: string[] = [], seen: string[] = []
  app.model.behavior = async function* (request) {
    if (request.system?.startsWith(ROUTING_PROMPT)) {
      const payload: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      if (!payload.contexts.length) return yield* textResponse(JSON.stringify(newTask('Ricetta', '')))
      if (payload.text === 'Senza burro') await first.promise
      order.push(payload.text)
      yield* textResponse(JSON.stringify({ action: 'EXISTING', contextId: payload.currentId, aim: 'Ricetta' }))
      if (payload.text === 'Anche senza latte') second.resolve()
      return
    }
    seen.push(JSON.stringify(request.messages))
    if (seen.length === 1) { started.resolve(); await worker.promise }
    yield* textResponse('OK')
  }
  try {
    const pending = ask(app.gateway, 'Proponi una ricetta.')
    await started.promise
    app.gateway.steer(say('Senza burro'))
    app.gateway.steer(say('Anche senza latte'))
    await second.promise
    first.resolve()
    worker.resolve()
    await pending
    assert.deepEqual(order, ['Anche senza latte', 'Senza burro'])
    assert.equal(seen.length, 2)
    assert.match(seen[1], /Senza burro[\s\S]*Anche senza latte/)
  } finally { first.resolve(); worker.resolve(); await app.dispose() }
})

for (const mode of ['stop', 'progress', 'stop-during-approval']) test('a new turn is classified before releasing a pending write, ' + mode, { timeout: 15000 }, async () => {
  const app = await sandbox()
  const hold = mode !== 'progress', recheck = mode === 'stop-during-approval'
  const entered = Promise.withResolvers<void>(), execute = Promise.withResolvers<void>()
  const routing = Promise.withResolvers<void>(), classified = Promise.withResolvers<void>()
  let writes = 0, workers = 0, calls = 0, approvals = 0
  if (recheck) app.ctx.on('tools/pre-execute', async (exec, next) => {
    const result = await next()
    if (exec.name === 'edit' && result.kind === 'allow' && !approvals++)
      app.gateway.steer(say('Espera, no escribas todavía.'))
    return result
  })
  app.ctx.tools.register(defineTool({ name: 'edit', description: 'Edit test file', parameters: { file_path: { type: 'string', required: true } },
    output: { schema: { type: 'string' }, render: (_args, value: string) => [{ type: 'text', text: value }] },
    execute: async () => { writes++; return 'ok' } }))
  app.model.behavior = async function* (request) {
    if (request.system?.startsWith(ROUTING_PROMPT)) {
      const payload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      if (!payload.contexts.length) return yield* textResponse(JSON.stringify(newTask('Draft', '')))
      routing.resolve()
      await classified.promise
      calls++
      yield* textResponse(JSON.stringify(recheck && !payload.recheck
        ? { action: 'CLARIFY', question: '¿Qué?', missingHistory: true, aim: 'Aclarar el destino', holdRunning: true }
        : { action: 'EXISTING', contextId: payload.currentId, aim: 'Verificación', hold: hold && !recheck, holdRunning: hold && !recheck }))
      return
    }
    if (++workers === 1) {
      entered.resolve()
      await execute.promise
      const id = ToolCallId('test-gate')
      yield { type: 'block-start', index: 0, blockType: 'tool-call' }
      yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: 'edit', arguments: '{"file_path":"draft.md"}' } }
      yield { type: 'finish', reason: { kind: 'tool-calls' } }
    } else yield* textResponse('OK')
  }
  try {
    app.gateway.followup(say('Write draft.md'))
    await entered.promise
    if (recheck) execute.resolve()
    else app.gateway.steer(say(hold ? 'Espera, no escribas todavía.' : '¿Cuánto tarda?'))
    await routing.promise
    execute.resolve()
    await new Promise(resolve => setTimeout(resolve, 40))
    assert.equal(writes, 0)
    classified.resolve()
    await app.gateway.whenIdle()
    assert.equal(writes, hold ? 0 : 1)
    assert.equal(approvals, recheck ? 1 : 0)
    assert.equal(calls, recheck ? 2 : 1)
  } finally { execute.resolve(); classified.resolve(); await app.dispose() }
})

test('similarity is a bounded local measurement independent of language, never an instruction', () => {
  assert.equal(fragmentDistance('Esperanza', '¿Puedes quitar Esperansa del encabezado?'), 1)
  assert.equal(fragmentDistance('قَمَر', 'هذا قَمَر.'), 0)
  assert.equal(fragmentDistance('カエデ', 'カエテは除外'), 1)
  assert.equal(fragmentDistance('採光', '采光那行先去掉'), 1)
  assert.equal(fragmentDistance('énergie', 'e\u0301nergie'), 0)
  assert.equal(fragmentDistance('unrelated', '全然違う'), undefined)
  assert.equal(fragmentDistance('y'.repeat(5000), 'y'.repeat(5000)), undefined)
})

test('an empty catalog records a promised attachment and its public subject on the first turn', async () => {
  const app = await sandbox()
  const seen: RoutingPayload[] = []
  try {
    app.model.behavior = async function* (request) {
      if (!request.system?.startsWith(ROUTING_PROMPT)) { yield* textResponse('OK'); return }
      const payload: RoutingPayload = JSON.parse((request.messages[0].content[0] as { text: string }).text)
      seen.push(payload)
      yield* textResponse(JSON.stringify(seen.length === 1
        ? { action: 'CREATE', title: '採用計画', awaitingFile: true, historyIndependent: true }
        : { action: 'CREATE', title: 'Planet sizes', historyIndependent: true }))
    }
    const first = await ask(app.gateway, 'あとで応募者数の集計を送ります。')
    assert.equal(app.store.routeReceipt(first.input.id)?.calls, 1)
    assert.equal(app.store.route(first.input.id)?.decision.turn?.awaitingFile, true)
    await ask(app.gateway, 'How wide is Mars?')
    assert.equal(seen.length, 2)
    assert.equal(seen[0].contexts.length, 0)
    assert.equal(seen[1].contexts[0].title, '採用計画')
    assert.equal(seen[1].contexts[0].awaitingFile, true)
    assert.doesNotMatch(JSON.stringify(seen[1]), /応募者数/)
    const separate = await ask(app.gateway, 'New topic: studio insulation')
    assert.equal(app.store.routeReceipt(separate.input.id)?.calls, 0)
    assert.equal(seen.length, 2)
  } finally { await app.dispose() }
})
