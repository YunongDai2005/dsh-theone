import type { ContinuationIntent } from './routing-bindings.ts'
import type { ContextDescriptor } from './types.ts'
import { continuesCurrent, pointedSubject, resumesWork, textFeatures } from './routing-policy.ts'
import { requestsReference } from './turn-reference.ts'

// A position in the dialogue, independent of the subject being discussed.
// A time word by itself ("I just arrived") is not a reference to an answer.
const POSITION = [
  /(?:你|我)(?:的)?上一?(?:条|句|轮)(?:消息|回复|回答|话)?|上一?(?:条|句|轮|段)(?:的|回复|回答|消息|说|提到)/,
  /(?:刚才|刚刚|刚)(?:你|我们?|咱们)?(?:提到|说|聊|讲|答|回|写|给|看|查|报|算|读|发|选|定|讨论|展示|显示)(?:到|过|了|出|出来)?的/,
  /(?:刚才|刚刚)(?=[那这的])/,
  /\b(?:(?:you|we|I) just (?:said|mentioned|discussed|saw|gave|wrote|read|showed|checked|calculated|answered)|(?:your|my|the) (?:last|previous) (?:reply|message|answer|response)|the one (?:above|just mentioned))\b/i,
]
// Possession in a follow-up can refer to the displayed subject. A pronoun
// inside a self-contained statement may instead refer to a new noun in it.
const PRONOUN = /^(?:(?:那|所以|请问|再问一下)[，,\s]*)?[它他她]的|^(?:(?:what|which|how|where|when|why|who)(?:['’]s)?(?:\s+\w+){0,3}\s+)?(?:its|that one['’]s)\s+\w+/i
const REDIRECT = /新话题|单独聊|另开|从头|换(?:件事|个话题|个问题)|回到|说回|接着聊|另(?:一|外)|别的|前者|后者|最初|原先|上上|之前|上次|先前|不是|并非|不指|不要(?:用|参考|沿用|管|提|考虑|看)(?!工具)|忽略|放一放|先放|对比|比较|比一比|两者|\b(?:new (?:topic|chat)|start over|from scratch|back to|return to|earlier|other|another|former|latter|instead|ignore|except|rather than|not (?:that|the|what|your)|both|compare)\b/i

export function mentionsLastReply(text: string): boolean {
  return POSITION.some(cue => cue.test(text)) || PRONOUN.test(text.trim()) || !!pointedSubject(text)
}

export function continuationIntent(text: string): ContinuationIntent | undefined {
  if (resumesWork(text)) return 'resume'
  if (continuesCurrent(text)) return 'follow-up'
  if (!mentionsLastReply(text) || REDIRECT.test(text) || requestsReference(text)) return
  return 'last-reply'
}

// A position is only a default. A distinct name from another topic overrides
// it. Include the exchange locally so a terse generated label cannot make a
// shared term look unique. Never add the exchange to the classifier payload.
export function competingSubject(text: string, foreground: string, contexts: readonly ContextDescriptor[], exchange: string): boolean {
  const names = (topic: ContextDescriptor) => [topic.title, topic.label, topic.project, ...topic.entities].join(' ')
  const current = contexts.find(topic => topic.id === foreground)
  if (!current) return true
  const here = names(current) + ' ' + exchange
  const subject = pointedSubject(text)
  // Without a positional marker the named class must actually occur here.
  if (subject && !POSITION.some(cue => cue.test(text)) && !here.toLowerCase().includes(subject.toLowerCase())) return true
  // Grammatical cues are not subject evidence. In particular the measure
  // word in a turn number must not match an unrelated title.
  const content = POSITION.reduce((rest, cue) => rest.replace(cue, ' '), text)
  const features = (value: string) => textFeatures(value.replace(/\.(?=\s|$)/g, ' '))
  const own = features(here)
  const terms = [...features(content)].filter(term => !own.has(term) && (term.length >= 3 || /^\p{Script=Han}{2}$/u.test(term)))
  if (!terms.length) return false
  return contexts.some(topic => {
    if (topic.id === foreground) return false
    const other = features(names(topic))
    return terms.some(term => other.has(term))
  })
}
