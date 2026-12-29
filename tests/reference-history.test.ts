import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { referenceHistory } from '../src/reference-history.ts'

const event = (seq: number, type: string, data: unknown) => ({ type, seq, data }) as SessionEvent
const request = (seq: number) => event(seq, 'user/message', { source: { kind: 'user' } })
const said = (seq: number) => event(seq, 'assistant/message', {
  message: { content: [{ type: 'reasoning', text: 'never carried' }, { type: 'text', text: 'visible answer' }] },
})
const links = event(2, 'user/message', { source: {
  kind: 'theone-links', scoped: true, related: ['A'], inputId: 'current', sourceIds: ['original'], facts: [],
} })
const end = (seq: number, kind = 'completed') => event(seq, 'turn/end', { reason: { kind } })
const summary = (seq: number, shadowedSeqs: number[]) => event(seq, 'compaction/summary', { shadowedSeqs })
const resume = event(9, 'user/message', { source: { kind: 'theone-note', expiredReference: true, cleanRestart: true } })
const history = (events: SessionEvent[]) => referenceHistory(events, () => true, () => false, 'B')

test('an interrupted reference cannot be recovered from a partial answer, a follow-up or a compaction', () => {
  const rows = [request(1), links, said(3), end(4, 'cancelled'), request(5), said(6), summary(7, [3, 4]), summary(8, [7])]
  const partial = history(rows)
  assert.equal(partial.visible.size, 0)
  assert.deepEqual([...partial.hidden], [2, 3, 6, 7, 8])
  assert.equal(partial.needsRestart, true)
  const clean = history([...rows, resume, request(10), said(11)])
  assert.ok(clean.revoked)
  assert.ok(!clean.needsRestart && !clean.hidden.has(11))
})

test('temporary references allow only the displayed reply on a completed turn', () => {
  const rows = [request(1), links, said(3), end(4), request(5), said(6)]
  const complete = history(rows)
  assert.deepEqual([...complete.hidden], [2, 3])
  assert.equal(complete.visible.get(3)?.text, 'visible answer')
  assert.doesNotMatch(JSON.stringify(complete.visible.get(3)), /never carried/)
  const withdrawn = referenceHistory(rows, id => id !== 'A')
  assert.equal(withdrawn.visible.size, 0)
  assert.ok(withdrawn.hidden.has(6) && withdrawn.needsRestart)
})

test('pre-upgrade lookups with foreign data quarantine the answer even without a briefing', () => {
  for (const [name, payload] of [
    ['theone_read_topic', { topicId: 'A', progress: ['external'] }],
    ['theone_search_history', { contextId: 'A', windows: [{ excerpts: ['external'] }] }],
    ['theone_lookup', { facts: ['external'] }],
  ]) {
    const call = event(2, 'tool/call', { name, arguments: '{"topicId":"A"}', callId: 'old' })
    const result = (value: unknown) => event(3, 'tool/result', {
      message: { content: [{ type: 'text', text: JSON.stringify(value) }], source: { callId: 'old' } },
    })
    const old = history([request(1), call, result(payload), said(4), end(5)])
    assert.ok(old.hidden.has(3) && old.hidden.has(4) && old.revoked)
    for (const safe of [{ topicId: 'A', referenceOnly: true, fields: [] }, { topics: [], windows: [] }, { facts: [] }, { contextId: 'B', windows: ['own'] }]) {
      const clean = history([request(1), call, result(safe), said(4), end(5)])
      assert.ok(!clean.revoked && !clean.hidden.has(4))
    }
  }
})
