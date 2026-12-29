import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeSession } from '../run-router.mjs'
import fake from './fake-model.mjs'
const session = { session_id: 'cache-test', threads: [{ id: 'long-topic-identifier-garden', title: 'Garden', description: 'Planning a garden' }],
  turns: [{ i: 0, text: 'Garden layout with a pond', gold: { thread: 'long-topic-identifier-garden' } },
    { i: 1, text: 'Garden layout with a wider path', gold: { thread: 'long-topic-identifier-garden' } }] }
async function replay(options, input = session, respond = fake) {
  const requests = []
  const client = { model: 'fixture', async complete(request) {
    requests.push(request)
    return { value: await respond(request), calls: 1, latency_ms: 0, usage: { input: 10, output: 5, cached: 0 },
      usage_by_call: [{ input: 10, output: 5, cache_hit: 0 }] }
  } }
  const rows = await routeSession(input, { client, mode: 'closed', ...options })
  return { requests, rows }
}
for (const variant of ['none', 'snapshot', 'compact', 'snapshot+compact']) {
  test(`product replay runs ${variant} through configuration, protocol and decision validation`, async () => {
    const { requests, rows } = await replay({ variant })
    assert.ok(rows.every(row => row.variant === variant && !row.error))
    assert.ok(rows.every(row => row.pred === session.threads[0].id))
    // A base snapshot could re-send a prior request or a withdrawn label.
    // Product routing always supplies the mask, even when the set is empty.
    assert.ok(requests.length > 0)
    for (const request of requests) {
      const wire = JSON.parse(request.user)
      assert.equal(wire.protocol, undefined)
      assert.equal(wire.snapshot, undefined)
      assert.deepEqual(wire.recent, [])
      assert.equal(request.system.includes('compact-v1'), variant.includes('compact'))
      assert.equal(request.maxTokens, 2048, 'output budget is unchanged')
    }
  })
}
test('unspecified/none variant and absent salt preserve every request byte; salt covers routing, recheck and cards', async () => {
  const baseline = await replay({}), explicit = await replay({ variant: 'none', cacheSalt: undefined })
  const sent = requests => requests.map(({ system, user, maxTokens, override }) => ({ system, user, maxTokens, override }))
  assert.deepEqual(sent(explicit.requests), sent(baseline.requests))
  // An unconfirmed CREATE must still exercise the recheck, including its salt.
  const salted = await replay({ variant: 'snapshot+compact', cacheSalt: 'isolated-run', cards: true },
    { ...session, threads: [{ id: 'unrelated', title: 'French lessons', description: 'Pronunciation' }] },
    async request => {
      const value = await fake(request)
      if (!request.tag.startsWith('route:')) return value
      const row = JSON.parse(value)
      return row.action === 'CREATE' ? JSON.stringify({ ...row, historyIndependent: false }) : value
    })
  assert.ok(salted.requests.length >= 3)
  assert.ok(salted.requests.every(r => r.system.startsWith('[cache-salt:"isolated-run"]\n')))
  assert.ok(salted.requests.some(r => r.maxTokens === 8192 && r.override?.thinking === null))
  assert.ok(salted.requests.some(r => r.tag.startsWith('card:')))
  assert.ok(salted.rows.every(r => !r.error && r.cache_salt === 'isolated-run'))
})
test('invalid variants and legacy variant combinations fail before invoking the model', async () => {
  await assert.rejects(() => replay({ variant: 'typo' }), /variant/)
  await assert.rejects(() => replay({ variant: 'compact', replay: 'legacy-v0' }), /product-v1/)
})
