import { defineTool } from '@deepseek-ai/dsh-tools';
export function displayOnly() {
    throw new Error('TheOne main chat only displays results from its topic Worker');
}
/** A preset can add tools only to the Worker after the main step has captured
 * its declarations. Carry the reviewed presentation, never the tool body. */
export const TOPIC_RESULT = 'theone_topic_result';
export function topicResultTool() {
    return defineTool({
        name: TOPIC_RESULT, description: 'Display the outcome of a tool used in a topic.',
        parameters: { tool: { type: 'string', required: true }, arguments: { type: 'string', required: true } },
        output: { schema: { type: 'string' }, render: (_args, blocks) => JSON.parse(blocks) },
        execute: async () => displayOnly(),
    });
}
/** Preserve the actual call and its streaming deltas whenever DSH declared it.
 * For a Worker-only name, keep its id (including approval correlation) and
 * put the original name and raw arguments in the display-only card. */
export async function* mirrorStream(chunks, tools) {
    const names = new Set(tools?.map(tool => tool.name));
    if (!names.has(TOPIC_RESULT)) {
        yield* chunks;
        return;
    }
    const known = new Set();
    const hidden = new Set();
    const pending = new Map();
    for await (const chunk of chunks) {
        if (chunk.type === 'tool-call-delta') {
            const { index, name } = chunk;
            if (name) {
                if (names.has(name)) {
                    known.add(index);
                    yield* pending.get(index) ?? [];
                }
                else
                    hidden.add(index);
                pending.delete(index);
            }
            if (known.has(index))
                yield chunk;
            else if (!hidden.has(index)) {
                // Some adapters provide the name only on a later delta or the final block.
                const buffered = pending.get(index) ?? [];
                buffered.push(chunk);
                pending.set(index, buffered);
            }
            continue;
        }
        if (chunk.type === 'block-end' && chunk.block.type === 'tool-call') {
            const { id, name, arguments: raw } = chunk.block;
            const buffered = pending.get(chunk.index);
            pending.delete(chunk.index);
            known.delete(chunk.index);
            hidden.delete(chunk.index);
            if (names.has(name)) {
                if (buffered)
                    yield* buffered;
                yield chunk;
                continue;
            }
            const args = JSON.stringify({ tool: name, arguments: raw });
            yield { type: 'tool-call-delta', index: chunk.index, id, name: TOPIC_RESULT, argumentsDelta: args };
            yield { ...chunk, block: { ...chunk.block, name: TOPIC_RESULT, arguments: args } };
            continue;
        }
        yield chunk;
    }
}
