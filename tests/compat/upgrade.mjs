// Run in two different Node processes against separate installs. Only the
// synthetic profile (SQLite + DSH's compressed JSONL sessions) survives.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { harness, ask, textResponse } from '../harness.ts'

const [root, phase] = process.argv.slice(2)
assert.ok(phase === 'save' || phase === 'resume')
const saving = phase === 'save'
const marker = join(root, 'expected.json')
const app = await harness(root, undefined, { compression: 'zstd' })
try {
  const progress = 'saved before upgrade'
  let step = 0
  app.model.behavior = async function* () {
    if (saving && step++ === 0) {
      const id = 'save-progress', name = 'theone_update_state', args = JSON.stringify({ state: progress })
      yield { type: 'block-start', index: 0, blockType: 'tool-call' }
      yield { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: args }
      yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: args } }
      yield { type: 'finish', reason: { kind: 'tool-calls' } }
    } else yield* textResponse(saving ? 'original reply' : 'resumed reply')
  }
  const turn = await ask(app.gateway, saving ? 'Qwen 那个' : '继续 Qwen 那个')
  assert.equal(turn.end?.data.reason.kind, 'completed', JSON.stringify(turn.end))
  assert.equal(turn.output, saving ? 'original reply' : 'resumed reply')
  const topic = app.ctx.theone.store.contexts().find(t => t.id === 'ctx_qwen_9070xt')
  assert.equal(topic.lastState, progress)
  const request = app.model.requests[0]
  assert.equal(request.sessionId, topic.workingSessionId)
  if (saving) await writeFile(marker, JSON.stringify(topic.workingSessionId))
  else {
    assert.equal(request.sessionId, JSON.parse(await readFile(marker, 'utf8')))
    const history = JSON.stringify(request.messages)
    assert.match(history, /original reply/)
    assert.match(history, /save-progress/)
    console.log('Upgrade passed: original topic session, reply, tool call and saved progress restored.')
  }
} finally {
  await app.close()
}
