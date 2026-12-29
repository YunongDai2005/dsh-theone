import { redactRoutingText, textFeatures } from "./routing-policy.js";
// The subject produced on CREATE should still fit on the next turn.
export const SUBJECT_LIMIT = 36;
const words = new Intl.Segmenter('und', { granularity: 'word' });
/** Public routing labels are intentionally lossy. Never send a path, address, number, code,
 * pasted message, or the raw fallback title (it can be a copy of the whole first request). */
export function routingLabel(text, limit = SUBJECT_LIMIT) {
    const label = redactRoutingText(text)
        .replace(/https?:\/\/\S+|(?:[a-z]:)?[\\/][^\s，。]+|\[REDACTED[^\]]*]/gi, ' ')
        .replace(/(?:[0-9一二三四五六七八九十〇零]{2,4}\s*年\s*)?[0-9一二三四五六七八九十]{1,3}\s*月\s*[0-9一二三四五六七八九十]{1,3}\s*[日号]?(?:\s*[至到–—-]\s*[0-9一二三四五六七八九十]{1,3}\s*[日号]?)?/g, ' ')
        .replace(/[一二三四五六七八九十两百千万亿零]*[百千万亿][一二三四五六七八九十两百千万亿零]*[元块]?/g, ' ')
        .replace(/[#A-Za-z0-9_.\-]*\d[#A-Za-z0-9_.\-]*|#[a-f]{3,8}\b|[a-z_-]{21,}/gi, ' ')
        .replace(/["“”‘’「」]/g, '').replace(/\s+/g, ' ').trim();
    if (label.length <= limit)
        return label;
    // Don't cut a word or a combining sequence in two.
    const end = words.segment(label).containing(limit)?.index ?? limit;
    return label.slice(0, end).trim();
}
/** Compare exactly the subject that a future classification would see. */
function subjectOf(title) {
    const first = title.split(/[，。！？,?!；;\n]/, 1)[0];
    return first.length <= SUBJECT_LIMIT ? routingLabel(first) : '';
}
export function copiesRequest(title, text) {
    const key = (s) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
    const subject = key(subjectOf(title));
    const message = key(routingLabel(text.slice(0, 2000), 2000));
    return !subject || message.startsWith(subject);
}
/** There is no routing decision on an empty catalog. Derive a small local label,
 * skipping generic openings and sensitive values instead of copying the whole request. */
export function firstTopicLabel(text) {
    for (const part of text.slice(0, 600).split(/[，。！？,?!；;\n]/)) {
        const subject = routingLabel(part).replace(/^(?:帮我|麻烦你|请你|我在做|please\s+)/i, '').trim();
        if (!subject || /^(?:你好|换件事|早上好|hi|hello|hey)$/i.test(subject))
            continue;
        return subject;
    }
    return /\p{Script=Han}/u.test(text) ? '新话题' : 'New topic';
}
/**
 * A named return is an explicit selection, not an example of the last correction.
 * Require a delimited subject in a single topic heading. Do not infer a destination
 * from old answers, file contents, partial ASCII names or a second instruction.
 */
export function namedReturn(text, contexts) {
    const request = text.trim().normalize('NFKC').toLowerCase();
    const prefix = /^(?:回到|说回|接着聊|(?:go )?back to\s+|return to\s+)([^,。!?;:\n]{2,48})(?:[,。!?;:\n]|$)/u.exec(request);
    const subject = prefix?.[1].trim();
    if (!subject || /^(?:上次|刚才|之前|前面|这个|那个|那份|那件|原来|the (?:other|previous|last))/.test(subject) ||
        /(?:和|以及|或者|对比|比较|另[一外]|换成|不是|不对|别用|单独|新话题|[\\/&]|\b(?:and|or|instead|another|new|compare)\b)/i.test(request))
        return;
    const matches = contexts.filter(topic => [topic.title, topic.label, topic.project].some(name => {
        if (!name)
            return false;
        const heading = name.normalize('NFKC').toLowerCase().trim();
        if (heading === subject)
            return true;
        if (subject.length < 3 || heading.length > 64)
            return false;
        const pos = heading.indexOf(subject);
        if (pos < 0)
            return false;
        const word = (s) => !!s && /[a-z0-9_-]/.test(s);
        return !(word(subject[0]) && word(heading[pos - 1])) &&
            !(word(subject.at(-1)) && word(heading[pos + subject.length]));
    }));
    if (matches.length !== 1)
        return;
    const rest = request.slice(prefix[0].length);
    if (rest) {
        // “Back to X, edit Y” may name a source before the actual destination.
        const words = [...textFeatures(rest)].filter(t => t.length > 1);
        const heading = (topic) => [topic.title, topic.label, topic.project].join(' ').normalize('NFKC').toLowerCase();
        const own = heading(matches[0]);
        for (const topic of contexts) {
            if (topic.id === matches[0].id)
                continue;
            if (sharedWords(rest, words, heading(topic)).some(term => term.length >= 3 && !own.includes(term)))
                return;
        }
    }
    return matches[0].id;
}
/** Matching stays local. Even a private topic can be found by words the user supplies again.
 * These cues are substrings of this request, never new information from the topic. */
function sharedWords(text, terms, source) {
    const lower = source.toLowerCase();
    const matches = [];
    for (const term of terms) {
        if (!lower.includes(term))
            continue;
        const prev = matches.at(-1);
        if (prev && /^\p{Script=Han}{2}$/u.test(term) && prev.endsWith(term[0]) && lower.includes(prev + term.slice(1)) && text.toLowerCase().includes(prev + term.slice(1))) {
            matches[matches.length - 1] += term.slice(1);
        }
        else
            matches.push(term);
        if (matches.length === 8)
            break;
    }
    return matches;
}
export function routingView(input) {
    const text = redactRoutingText(input.text).slice(0, 2000);
    const terms = [...textFeatures(text)].filter(term => term.length >= 2 && text.toLowerCase().includes(term));
    const contexts = input.contexts.map(context => {
        const hidden = input.maskedTopics?.has(context.id);
        const keywords = sharedWords(text, terms, [context.title, context.summary, context.lastState,
            ...context.entities, ...context.keywords].join(' '));
        const title = hidden || context.localTitle ? '' : subjectOf(context.title);
        const project = !hidden && context.project && text.toLowerCase().includes(context.project.toLowerCase()) ? routingLabel(context.project) : undefined;
        return { id: context.id, title: title || '…', summary: '', lastState: '', entities: [], keywords,
            ...(project ? { project } : {}), ...(context.activity ? { activity: context.activity } : {}), ...(context.status ? { status: context.status } : {}) };
    });
    const lookup = new Map(contexts.map(topic => [topic.id, topic]));
    const running = input.running && lookup.has(input.running.topicId) ? { topicId: input.running.topicId,
        request: sharedWords(text, terms, input.running.request).join(' '), progress: sharedWords(text, terms, input.running.progress).join(' ') } : undefined;
    const corrections = input.corrections?.flatMap(correction => {
        // A one-off correction such as “the other shop” cannot silently teach that
        // every homepage question belongs there, especially after a privacy change.
        if (input.maskedTopics?.has(correction.rightId) || (correction.wrongId && input.maskedTopics?.has(correction.wrongId)))
            return [];
        const right = input.contexts.find(topic => topic.id === correction.rightId);
        if (!right)
            return [];
        const heading = (topic) => [topic.title, topic.label, topic.project].join(' ').toLowerCase();
        const target = heading(right);
        const example = correction.text.toLowerCase();
        const rivals = input.contexts.filter(topic => topic.id !== right.id).map(heading);
        if (terms.some(term => !target.includes(term) && !example.includes(term) && rivals.some(name => name.includes(term))))
            return [];
        const shared = sharedWords(text, terms, correction.text);
        return shared.length ? [{ ...correction, text: shared.join(' ') }] : [];
    });
    // Give the router only names of available fields. The value is selected AFTER the destination.
    const facts = input.facts?.map(fact => ({ ...fact, topic: routingLabel(fact.topic), label: routingLabel(fact.label), value: '' }));
    const projects = input.projects?.filter(project => text.toLowerCase().includes(project.name.toLowerCase()));
    const recheck = input.recheck && { ...input.recheck, terms: input.recheck.terms?.filter(term => text.toLowerCase().includes(term.toLowerCase())) };
    return { ...input, text, contexts, corrections, facts, running, projects, recheck, recent: [] };
}
