import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RoutingBindings } from '../src/routing-bindings.ts'
import { directCorrection } from '../src/routing-policy.ts'
import { competingSubject, continuationIntent } from '../src/turn-focus.ts'
import type { ContextDescriptor } from '../src/types.ts'

function topic(title: string, id = title): ContextDescriptor {
  return { id, title, summary: '', lastState: '', entities: [], keywords: [] }
}

test('dialogue position is independent of the domain, sentence length and requested answer format', () => {
  for (const text of ['刚才那幅画落款是什么？', '上条回复的结论是怎么得出来的？请一步步解释理由。',
    '你刚说的那台仪器叫什么？不用工具，只写名称。', 'How far away was the island we just discussed?',
    'Could you explain your previous answer in more detail?', '那台仪器的读数是多少？',
    'What was its name?', '它的参数是多少？']) assert.equal(continuationIntent(text), 'last-reply', text)
  assert.equal(continuationIntent('继续。'), 'resume')
  assert.equal(continuationIntent('why?'), 'follow-up')
})

test('past events, topic changes, contrasts and deliverable requests have no automatic owner', () => {
  for (const text of ['刚才我在车站等人。', '昨天那个呢？', '我刚刚到家', '回到之前的草图，刚才那件事先放一放。',
    '新话题，刚才那幅画不谈了', '比较刚才那两种做法', '用刚才的日期写一封邀请函', '我说的不是刚才那一台',
    'I just arrived at work.', 'I bought a bike and its brakes squeak.', 'Use the dates in your last message to draft a note.',
    'I meant the other one.', 'What was that earlier project called?']) assert.equal(continuationIntent(text), undefined, text)
})

test('a competing name defeats recency but a shared name in a terse answer does not', () => {
  const topics = [topic('极光远洋观测站', 'A'), topic('云杉值班表', 'B')]
  assert.equal(competingSubject('刚才极光的安排是什么？', 'B', topics, ''), true)
  assert.equal(competingSubject('刚才那座观测站叫什么？', 'B', topics, '云杉观测站'), false)
  assert.equal(competingSubject('那座观测站的坐标呢？', 'B', topics, '云杉观测站'), false)
  assert.equal(competingSubject('那座观测站的坐标呢？', 'B', topics, '一份值班表'), true)
  assert.equal(competingSubject('你上一条回复的结果呢？', 'B', [topic('一条独木舟', 'A'), topics[1]], ''), false)
  assert.equal(competingSubject('Which was in your last reply, Juniper?', 'B', [topic('Juniper', 'A'), ...topics.slice(1)], ''), true)
})

test('relative corrections discover the shared subject from language and require a unique alternative', () => {
  for (const [unit, subject] of [['艘', '科考船'], ['列', '慢车'], ['台', '发电机'], ['架', '滑翔机'], ['盏', '航标灯']]) {
    const topics = ['青叶', '山岚', '墨玉'].map((name, i) => topic(name + subject, String(i)))
    const previous = { id: 'turn', text: '刚才那' + unit + subject + '的名字是什么？', contextId: '1' }
    for (const hint of ['我说的是另一' + unit + subject, '我指的是另一个。']) {
      const decision = directCorrection(hint, previous, topics.slice(0, 2))
      assert.equal(decision?.contextId, '0', hint)
      assert.equal(decision?.correctionOf, 'turn')
      assert.equal(decision?.resolvedAlternative, true)
      assert.equal(directCorrection(hint, previous, topics), undefined, 'three subjects')
      assert.equal(directCorrection(hint, { ...previous, contextId: 'X' }, topics.slice(0, 1)), undefined, 'no shared subject')
    }
  }
  const previous = { id: 'prev', text: 'Which pier was the ferry we just discussed using?', contextId: 'a' }
  const topics = [topic('Tide ferry', 'a'), topic('Sand ferry', 'b'), topic('Ferryboat museum', 'c')]
  assert.equal(directCorrection('I meant the other ferry.', previous, topics)?.contextId, 'b')
  assert.equal(directCorrection('I meant the other one.', previous, topics)?.contextId, 'b')
  assert.equal(directCorrection('I meant the other one.', { ...previous, text: 'Which one?' }, topics), undefined)
})

test('prefaces, quoted text and extra instructions never auto-replay a previous request', () => {
  const topics = [topic('灰鲸剧场', 'a'), topic('小岛剧场', 'b')]
  const prev = { id: 'q', contextId: 'a', text: '那家剧场的地址在哪？' }
  for (const hint of ['哎，我说的是另一家。', '他说，我指的是另一家剧场', '他问我说的是另一家', '我没说我指的是另一家',
    '先订票，我说的是另一家', '啊，我说的是另一家，帮我订票。'])
    assert.equal(directCorrection(hint, prev, topics), undefined, hint)
  assert.equal(directCorrection('He said, I meant the other theater.', prev, [topic('Hill theater', 'a'), topic('Bay theater', 'b')]), undefined)
})

test('the latest foreground slot cannot silently slide to an older reply', () => {
  for (const issue of ['closed', 'dupe', 'deleted', 'retracted', 'incomplete', 'session']) {
    const refs = new RoutingBindings(':memory:', 'gateway', sources => !sources.some(s => s.messageId === 'invalid'))
    const topics = new Set(['a', 'b'])
    try {
      for (const id of ['first', 'last']) refs.record({ id, topicId: id === 'first' ? 'a' : 'b', kind: 'reply',
        source: 'foreground', sessionId: issue === 'session' && id === 'last' ? 'other' : 'main',
        sources: issue === 'retracted' && id === 'last' ? [{ messageId: 'invalid', contextId: 'b', revision: 1 }] : [],
        incomplete: issue === 'incomplete' && id === 'last' })
      if (issue === 'closed') refs.closeReference('last')
      if (issue === 'dupe') refs.record({ id: 'last', topicId: 'a', kind: 'reply', source: 'foreground', sessionId: 'main', sources: [] })
      if (issue === 'deleted') topics.delete('b')
      assert.equal(refs.continuation(topics, 'a', 'last-reply', 'main').status, 'conflict', issue)
    } finally { refs.close() }
  }
})

test('manually choosing a topic stops implicit capture without expiring real reply ids', () => {
  const refs = new RoutingBindings(':memory:', 'gateway', () => true)
  const topics = new Set(['work', 'aside'])
  try {
    for (const topicId of topics) refs.record({ id: 'reply-' + topicId, sessionId: 'chat', topicId,
      kind: 'reply', source: 'foreground', sources: [] })
    assert.equal(refs.continuation(topics, 'work', 'resume', 'chat').topicId, 'aside')
    refs.clearForeground()
    assert.equal(refs.attention(topics), undefined)
    assert.equal(refs.continuation(topics, 'work', 'resume', 'chat').status, 'none')
    assert.equal(refs.resolve({ replyTo: 'reply-aside' }, topics).topicId, 'aside')
  } finally { refs.close() }
})
