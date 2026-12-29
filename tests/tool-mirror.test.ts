import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ToolCallId, type StreamChunk } from '@deepseek-ai/dsh-llm'
import { mirrorStream, TOPIC_RESULT } from '../src/tool-mirror.ts'

const tools = [TOPIC_RESULT, 'visible'].map(name => ({ name, description: name, parameters: {} }))
const id = ToolCallId('call')
async function collect(input: AsyncIterable<StreamChunk>) {
  const result: StreamChunk[] = []
  for await (const chunk of input) result.push(chunk)
  return result
}
const chunks = async function* (name: string, delayedName: boolean): AsyncGenerator<StreamChunk> {
  yield { type: 'block-start', index: 0, blockType: 'tool-call' }
  yield { type: 'tool-call-delta', index: 0, id, argumentsDelta: '{' }
  yield { type: 'tool-call-delta', index: 0, id, ...(delayedName ? { name } : {}), argumentsDelta: '}' }
  yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: '{}' } }
}

test('a declared tool keeps all argument deltas even when its name arrives last', async () => {
  for (const delayed of [true, false])
    assert.deepEqual(await collect(mirrorStream(chunks('visible', delayed), tools)), await collect(chunks('visible', delayed)))
})

test('a Worker-only tool produces one display card with its original correlation id and arguments', async () => {
  const args = JSON.stringify({ tool: 'worker_only', arguments: '{}' })
  for (const delayed of [true, false])
    assert.deepEqual(await collect(mirrorStream(chunks('worker_only', delayed), tools)), [
      { type: 'block-start', index: 0, blockType: 'tool-call' },
      { type: 'tool-call-delta', index: 0, id, name: TOPIC_RESULT, argumentsDelta: args },
      { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: TOPIC_RESULT, arguments: args } },
    ])
})
