export function expiredResult(event) {
    return event.type === 'tool/result' && typeof event.surfaceOp === 'object' && event.surfaceOp.op === 'replace'
        && event.data.message.content.length === 1 && event.data.message.content[0].type === 'text'
        && event.data.message.content[0].text === 'Reference expired.';
}
// In older logs a direct topic/history lookup could return another topic even
// without a briefing. Do not replay answers derived from such an untracked result.
function untrackedResult(event, reader) {
    const message = event.data.message;
    if ('isError' in message && message.isError)
        return false;
    const text = message.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('').trim();
    if (!text)
        return false;
    try {
        const result = JSON.parse(text);
        if (!result || typeof result !== 'object')
            return true;
        if (reader && (result.contextId === reader || result.topicId === reader))
            return false;
        // A current, refused field-level read contains only the supplied id and
        // an empty array. It does not invalidate the next step of the live tool loop.
        if (Array.isArray(result.fields) && !result.fields.length &&
            Object.keys(result).every(key => ['topicId', 'referenceOnly', 'fields'].includes(key)))
            return false;
        if (result.contextId || result.topicId)
            return true;
        const lists = [result.related, result.topics, result.facts, result.windows].filter(Array.isArray);
        return !lists.length || lists.some(items => items.length > 0);
    }
    catch {
        return true;
    }
}
/** Read the canonical log without changing it. This projection is used for the next worker
 * request, search, and background extraction, including after a restart or a compaction. */
export function referenceHistory(events, allowed, invalid = () => false, reader) {
    const visible = new Map();
    let active;
    const hidden = new Set();
    const tools = new Set();
    const permitted = new Map();
    let restricted = false, revoked = false;
    function blocked(id) {
        if (!permitted.has(id))
            permitted.set(id, allowed(id));
        return !permitted.get(id);
    }
    for (const event of events) {
        // A later rewrite may quote a previous answer. On withdrawal retire the generated
        // chain as far as the first known clean restart, retaining the user's own messages.
        if (event.type === 'turn/start')
            tools.clear();
        if (event.type === 'turn/end') {
            if (active && event.data.reason.kind !== 'completed') {
                restricted = revoked = true;
                for (const [seq, item] of visible)
                    if (item.stamp === active)
                        visible.delete(seq);
            }
            active = undefined;
        }
        if (expiredResult(event))
            continue;
        if (event.type === 'user/message') {
            const source = event.data.source;
            if (source.kind === 'theone-note' && (source.excludedRoute || source.expiredReference)) {
                if (source.cleanRestart)
                    restricted = false;
                continue;
            }
            if (source.kind === 'theone-outcome') {
                if (source.stamp.related.some(blocked) || invalid(source.stamp))
                    restricted = revoked = true;
                if (restricted)
                    hidden.add(event.seq);
                continue; // This is an intentional projection of otherwise hidden nodes.
            }
            if (source.kind === 'theone-links') {
                active = { related: source.related, sourceIds: source.sourceIds ?? [], facts: source.facts ?? [],
                    ...(source.inputId ? { inputId: source.inputId } : {}) };
                hidden.add(event.seq);
                // Older versions also attached untracked recent and literal hits. Their origin cannot
                // be certified, so keep the user's own question but do not replay the generated result.
                restricted ||= !source.scoped || !source.related.length || source.related.some(blocked) || invalid(source);
                revoked ||= restricted;
            }
            if (restricted && source.kind === 'theone-context' && !source.localOnly)
                hidden.add(event.seq);
        }
        if (event.type === 'tool/call') {
            const { name, arguments: args, callId } = event.data;
            if (name === 'theone_read_topic' || name === 'theone_lookup' ||
                name === 'theone_search_history' && /"(?:everywhere|topicId)"\s*:/.test(args))
                tools.add(callId);
        }
        if (event.type === 'tool/result' && tools.delete(event.data.message.source.callId)) {
            hidden.add(event.seq);
            if (!active && untrackedResult(event, reader))
                restricted = revoked = true;
        }
        if ((active || restricted) && (event.type === 'assistant/message' || event.type === 'tool/result' || event.type === 'tool/call')) {
            hidden.add(event.seq);
            if (active && !restricted && event.type === 'assistant/message') {
                const text = event.data.message.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n').trim();
                if (text)
                    visible.set(event.seq, { text, stamp: active });
            }
        }
        if (event.type === 'compaction/summary' && event.data.shadowedSeqs.some(seq => hidden.has(seq)))
            hidden.add(event.seq);
        if (event.type !== 'system/message' && event.type !== 'developer/message' &&
            'sourceEventSeqs' in event && event.sourceEventSeqs?.some(seq => hidden.has(seq)))
            hidden.add(event.seq);
    }
    return { hidden, revoked, visible, needsRestart: restricted };
}
