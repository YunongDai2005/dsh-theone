import { localTopicName, newIndependentTopic, redactRoutingText, textFeatures } from './routing-policy.ts'
import type { ContextDescriptor, Decision } from './types.ts'

/** A request for a concrete part of another conversation. Never a topic digest. */
export type Field = 'dates' | 'amount' | 'budget' | 'color' | 'identifier' | 'format' | 'passage' | 'url'
export interface SourceLine {
  topicId: string
  messageId: string
  role: 'user' | 'assistant'
  text: string
}
export interface TurnReference {
  topicId: string
  messageId: string
  field: Field
  value: string
}

const BACK = /刚才|刚刚|前面|上面|上文|上一[条句段轮次份版]|上次|先前|原来|之前|前一|你说的|定下|这(?:几天|一段|段|个|份|一条)|那(?:张|几天|段|个|份|条|笔|种|组|些|边|一)|同款|同样|照着|(?:和|跟)(?:我|上次|之前|原来|刚才)(?:的)?一样|\b(?:that|those|same|previous|last|above|earlier|you (?:just )?said)\b/i
const TRANSFER = /只看|只用|引用|拿来|同款|同样|(?:和|跟)(?:我|上次|之前|原来|刚才)(?:的)?一样|比一下|用于|套用|照搬|参照|参考|借用|沿用|复制|复用|换成|填入|填进|放到|放进|用到|应用到|写入|写进|对比|比较|结合|拿.{1,35}(?:做|去|来)|(?:用|按|把|照).{1,45}(?:写|做|改|算|用于|给|放|填|发|生成|整理)|\b(?:style of|use|using|copy|compare|apply|reuse|combine|bring|transfer|borrow|based on|same as)\b/i
const NEGATED = /不要(?:参考|用|引用|带|借|读取|关联)|别(?:参考|用|带|借|引用|看)|[不无]需(?:要)?(?:参考|引用|带|旧|历史)|不(?:用|引用|参考|要沿用|要关联)|(?:独立|单独|从头)(?:来|写|做|聊|开始)|\b(?:don['’]t|do not|without|independent(?:ly)?|from scratch|ignore previous)\b/i

export function backwardPointer(text: string): boolean { return BACK.test(text) }
const splitRequest = (text: string) => text.split(/[，,。；;！？!\n]|\bbut\b/i)
export function requestsReference(text: string): boolean {
  // A backward word ("previous", "之前") often means a return to the topic
  // being asked about. It does not by itself ask for a field from the foreground.
  // Asking about a completed action is not an instruction to repeat it.
  text = text.replace(/\bdid (?:you|we|I|they) (?:use|apply|copy|reuse|combine|bring|transfer|borrow)\b/gi, ' ')
  if (NEGATED.test(text)) {
    // “借一下刚才的格式，别带上原文” still asks for structure. A veto on
    // history in general, or a veto we cannot scope to a field, always wins.
    const clauses = splitRequest(text)
    if (clauses.some(part => NEGATED.test(part) && (!fieldsIn(part).length &&
      !/原文|原话|内容|正文|文字|工具|\b(?:content|text|tools?)\b/i.test(part) ||
      /独立|单独|从头|历史|旧资料|\b(?:independent(?:ly)?|from scratch|ignore previous)\b/i.test(part)))) return false
    return clauses.some(part => !NEGATED.test(part) && TRANSFER.test(part) && fieldsIn(part).length > 0)
  }
  // A qualifier or objection after the requested output is not in itself
  // permission to fetch material. Keep input and output roles distinct.
  return TRANSFER.test(text) || (BACK.test(text) &&
    /翻译|转成|改写|改成|润色|原话|译成|照搬|复制|原文|摘要|总结|发给|套上|\b(?:translate|rewrite|turn|quote|copy|summari[sz]e)\b/i.test(text))
}
function fieldsIn(text: string): Field[] {
  const fields: Field[] = []
  if (/日期|起止|时间段|(?:那|这|哪)几天|出发日|几号|日程|档期|出行时间|\b(?:dates?|days?|time ?(?:span|range))\b/i.test(text)) fields.push('dates')
  if (/预算|经费|\bbudget\b/i.test(text)) fields.push('budget')
  if (/金额|总价|报价|价格|单价|房价|票价|费用|那笔钱|\b(?:amount|total|prices?|cost|quotes?)\b/i.test(text)) fields.push('amount')
  if (/颜色|配色|色值|色号|色码|主色|品牌色|[红橙黄绿青蓝紫粉黑白灰]色|(?:刚才|之前|那)[的个抹种]*[红橙黄绿青蓝紫粉黑白灰]|\b(?:colou?rs?|palette|hex|blue|green|red)\b/i.test(text)) fields.push('color')
  if (/编号|代号|货号|订单号|登记号|单号|票号|序列号|\b(?:identifier|code|ticket number|order number|id)\b/i.test(text)) fields.push('identifier')
  if (/格式|版式|排版|模板|结构|\b(?:format|layout|template|structure)\b/i.test(text)) fields.push('format')
  if (/链接|网址|\b(?:url|link)\b/i.test(text)) fields.push('url')
  // A whole passage requires an explicit transformation of visible text, never just "use that".
  if (!fields.length && BACK.test(text) && /原话|这段|那段|上(?:一)?[段句条]|原文|回复|文案|草稿|这封|那封|\b(?:reply|sentence|paragraph|message|draft|text)\b/i.test(text) &&
    /翻译|转成|改写|润色|抄|原话|译成|照搬|复制|改成|原文|摘要|总结|发给|\b(?:translate|rewrite|turn|quote|copy|summari[sz]e)\b/i.test(text)) fields.push('passage')
  return fields
}

// Restrict extraction to the input side of a transfer. A field mentioned only in
// the requested output ("用日期写预算报告") or as an exclusion is not permission.
const COMPARE = /对比|比较|比一下|比一比|\bcompare\b/i
const QUOTE_PAIR = /(?:两|这两|那两|2)\s*[个份家组条]?(?:的)?报价|\b(?:both|two) (?:price )?quotes?\b/i
const QUOTE = /报价|\bquotes?\b/i
const excluded = /(?:不要|别|无需|不需要|不含|不带|不写|不提|去掉|排除|忽略|不用|除去|不包括)|\b(?:except|excluding|omit|skip|ignore|leave out|without|don['’]t|do not)\b/i
function inputPhrase(text: string): string {
  if (COMPARE.test(text)) return text
  // Stop at the verb introducing the output or a named destination.
  const scope = /(?:只用|沿用|借用|套用|复用|复制|参考|用(?!于|到)|按|把|拿|照|参照|取|从)(.{1,80}?)(?:去?[写做改填]|(?<!预)算|发给|放[入进到]|给|用于|用到|应用到|生成|整理成|转成|变成|套到)/i.exec(text)
    ?? /\b(?:use|using|reuse|apply|copy|borrow|take)\s+(.{1,100}?)\s+(?:to|for|into|on|when|in)\b/i.exec(text)
  // Keep pointer words for passage recognition.
  return scope?.[1] || text
}

export function requestedFields(text: string): Field[] {
  if (!requestsReference(text)) return []
  const clauses = splitRequest(text)
  const omit = new Set(clauses.filter(part => excluded.test(part)).flatMap(fieldsIn))
  const phrase = inputPhrase(text)
  const positive = fieldsIn(phrase)
  // '把上一段改成邮件' needs the transformation verb to recognize a passage.
  if (!positive.length && fieldsIn(text).includes('passage')) positive.push('passage')
  if (clauses.some(part => excluded.test(part) && /原文|原话|正文|内容|文字|\b(?:text|content)\b/i.test(part))) omit.add('passage')
  return positive.filter(field => !omit.has(field))
}

// An optional saved fact follows the same boundary as a value read from the
// user's words. Mentioning a label in an exclusion or in the output is insufficient.
export function requestsFact(text: string, label: string): boolean {
  const key = label.trim().toLowerCase()
  if (!key || !requestsReference(text) || !inputPhrase(text).toLowerCase().includes(key)) return false
  const fields = requestedFields(text)
  return fieldsIn(label).every(field => fields.includes(field)) &&
    !splitRequest(text).some(clause => excluded.test(clause) && clause.toLowerCase().includes(key))
}

function comparisonOnly(text: string) {
  return COMPARE.test(text) && QUOTE.test(text) &&
    !/写入|写进|加[入到]|填[入进]|放[进到]|修改|更新|\b(?:add to|update|edit|write into)\b/i.test(text)
}

/**
 * A new artifact can require a field from the foreground without belonging to it.
 * Only override a selection of the source itself. Named destinations, updates to an
 * existing draft and direct follow-ups retain the router's choice.
 */
export function separateDeliverable(text: string, decision: Decision, topics: ContextDescriptor[], foreground?: string): Decision {
  const creating = decision.action === 'CREATE'
  if (!decision.correctionOf && !decision.alternateIds?.length &&
    comparisonOnly(text) && requestedFields(text).includes('amount') && (!creating || decision.aside)) {
    return { ...newIndependentTopic(text, topics, 'compare-quotes'), historyIndependent: false,
      relatedIds: [...new Set([...(decision.relatedIds ?? []), ...(decision.contextId ? [decision.contextId] : [])])] }
  }
  if (decision.action === 'CLARIFY' || decision.correctionOf || decision.alternateIds?.length || !requestsReference(text) ||
    (!creating && (!foreground || decision.contextId !== foreground || !backwardPointer(text))) ||
    (!requestedFields(text).length && !decision.imports?.length && !decision.relatedIds?.length)) return decision
  if (/继续|接着|重写|重做|修改|写回|追加|更新|原来那|接上|补充|接下来|\b(?:continue|revise|edit|update|extend)\b/i.test(text)) return decision
  const item = text.match(/(?:写|拟|起草|做|建|发|生成|转成|整理成|改成|翻译成)(?:一?[篇份封条张个段套版页]|一下|个新)?([^，。；！？\n]{0,18}?(?:消息|通知|邮件|短信|文案|文稿|邀请函|报告|合同|表格|幻灯片|清单|海报|网站|网页|页面|简历|证明|便条|备忘录|信件|申请|申请书|请假条|计划书|演讲稿|公告|方案|日历|新计划|HTML|PPT|PDF))/i)?.[1]
    ?? text.match(/\b(?:draft|write|compose|start|create|make|turn .{1,32} into)\s+(?:(?:a|an|new|another|separate)\s+)*([^\n,.!?]{0,28}?\b(?:message|request|note|letter|memo|email|article|report|presentation|file|page|website|poster|draft|spreadsheet|invoice|document|announcement|invitation))\b/i)?.[1]
  if (creating) {
    // Model-generated titles sometimes repeat a source detail the user did not request.
    // The title itself reaches the answering model, so derive it from this input as well.
    const { label, ...rest } = decision
    return { ...rest, ...localTopicName(item ?? text, topics), ...(label && text.toLowerCase().includes(label.toLowerCase()) ? { label } : {}) }
  }
  if (!item || !foreground) return decision
  const source = topics.find(topic => topic.id === foreground)
  if (!source || source.title.toLowerCase().includes(item.trim().toLowerCase())) return decision
  return { ...newIndependentTopic(item, topics, 'referenced-deliverable'), historyIndependent: false,
    relatedIds: [foreground], ...(decision.imports ? { imports: decision.imports } : {}) }
}

/** Only fields the user requests may leave this topic. Field values must come from the source text. */
const DATES = /(?:(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]?(?:\s*(?:到|至|[-~～—–])\s*(?:(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*)?\d{1,2}\s*[日号]?)?|\b\d{4}-\d{2}-\d{2}\b(?:\s*(?:到|至|to|through|[~～—–])\s*\d{4}-\d{2}-\d{2}\b)?|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:\s*(?:to|through|[-–])\s*\d{1,2})?(?:,\s*\d{4})?\b)/gi
const MONEY = /(?:预算|经费|总价|报价|金额|单价|价格|费用|房价|票价|\b(?:budget|total|quote|amount|cost|price)\b)\s*(?:[为是约共在]|定为|改为|改成|调整为|is|of|was|:|：)?\s*((?:[¥￥$€£]|USD|CNY|RMB)?\s*(?:\d+(?:,\d{3})*(?:\.\d+)?|[一二三四五六七八九十两百千万亿]+)\s*(?:万元?|元|块钱?|美元|人民币|USD|CNY|RMB)?)/gi
const CODE = /(?:编号|代号|货号|订单号|登记号|单号|票号|序列号|\b(?:identifier|ticket number|order number|code|id)\b)\s*(?:[为是]|定为|改为|改成|is|:|：)?\s*([A-Z0-9][A-Z0-9_-]{1,47})(?![\w-])/gi
const unique = (values: string[]) => {
  const found = [...new Set(values.map(value => value.trim()).filter(Boolean))]
  return found.length === 1 ? found[0] : undefined
}
function formatOf(text: string): string | undefined {
  const shape = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const heading = /^(#{1,6})\s/u.exec(line)?.[1]
    if (heading) return heading + ' …'
    if (/^[-*•]\s/u.test(line)) return '- …'
    if (/^\d+[.、)]\s*/u.test(line)) return '1. …'
    if (/^\|.*\|$/u.test(line)) return '| ' + Array(Math.min(12, line.split('|').length - 2)).fill('…').join(' | ') + ' |'
    return '…'
  })
  return shape.length && shape.length <= 24 && shape.some(line => line !== '…') ? shape.join('\n') : undefined
}

type Selection = { value?: string; ambiguous?: boolean }
function extract(field: Field, line: SourceLine): Selection {
  const text = redactRoutingText(line.text).trim()
  if (!text || /(?:密钥|口令|验证码|密码|令牌|api[_ -]?key|password|secret|access.token|\[REDACTED)/i.test(text)) return {}
  if (field === 'passage' || field === 'format') {
    if (line.role !== 'assistant') return {}
    const value = field === 'format' ? formatOf(text) : text.length <= 2000 ? text : undefined
    return value ? { value } : { ambiguous: true }
  }
  // Questions, hypotheticals and abandoned values must not silently become confirmed facts.
  const parts = text.split(/(?<=[。！？!?；;，\n])|,\s+(?!\d)/u).filter(part => !/[?？]|假如|假设|也许|暂定|备选|可能|如果|要不要|未确认|撤回|作废|\b(?:maybe|what if|tentative|unconfirmed|cancelled)\b/i.test(part))
  // A value followed by an unlabeled alternative (e.g. a second price) is not unique.
  if (['amount', 'budget', 'dates'].includes(field) && parts.some(part =>
    /(?:\d|[十百千万亿日号元])\s*(?:或(?:者)?|还是|到时再选|\/|\bor\b)\s*[¥￥$€£]?\s*(?:\d|[一二三四五六七八九十两])/i.test(part))) return { ambiguous: true }
  const values = parts.flatMap(part => {
    if (field === 'dates') return Array.from(part.matchAll(DATES), m => m[0])
    if (field === 'color') return Array.from(part.matchAll(/#(?:[a-f0-9]{6}|[a-f0-9]{3})(?![\w])/gi), m => m[0])
    if (field === 'identifier') return Array.from(part.matchAll(CODE), m => m[1]).filter(v => /\d/.test(v))
    if (field === 'url') return Array.from(part.matchAll(/https?:\/\/[^\s，。；！？<>"'()]+/gi), m => m[0])
      .filter(url => /^https?:\/\/[a-z0-9.-]+(?:\/[\w./-]*)?$/i.test(url) && URL.canParse(url))
    return Array.from(part.matchAll(MONEY)).filter(m => /预算|经费|\bbudget\b/i.test(m[0]) === (field === 'budget')).map(m => m[1])
  })
  return { value: unique(values), ambiguous: values.length > 0 }
}

/** Newest first. User statements outrank an assistant's guess or suggestion. */
export function selectReference(lines: SourceLine[], field: Field): TurnReference | undefined {
  const visible = field === 'passage' || field === 'format'
  for (const line of lines) {
    if (line.role !== (visible ? 'assistant' : 'user')) continue
    if (!visible && /取消|别用|不要用|作废|撤回|忘掉|不再使用|\b(?:forget|discard|cancel|withdraw)\b/i.test(line.text)) return undefined
    const match = extract(field, line)
    if (match.value) return { field, value: match.value, messageId: line.messageId, topicId: line.topicId }
    if (match.ambiguous) return undefined
  }
  return undefined
}

/** Resolve "that" against the actual foreground BEFORE filtering. If the thing the user
 * pointed at is blocked, never silently choose a different, older, readable source. */
export function referenceTopics(text: string, decision: Decision, lines: SourceLine[], topics: ContextDescriptor[],
  allowed: (topicId: string) => boolean): string[] {
  if (!requestsReference(text) || decision.aside || decision.correctionOf || decision.reason === 'explicit-new-topic') return []
  const related = [...new Set(decision.relatedIds ?? [])].filter(id => !decision.alternateIds?.includes(id))
  const preceding = lines[0]?.topicId
  const deictic = backwardPointer(text)
  const compare = COMPARE.test(text)
  const terms = [...textFeatures(inputPhrase(text))].filter(term => term.length > 1 &&
    !/日期|几天|预算|金额|价格|报价|颜色|色号|主色|编号|链接|格式|之前|刚才|前面|那个|上面|这个|那几|上一|一条|一下|帮我|把它|对比|比较|两份|借用|沿用|使用|参考|模板|结构|那份|刚刚|前一|^(?:the|and|both|two|compare|quotes?|use|that|last|same|previous|for|dates?|color|format|price)$/.test(term))
  const named = topics.filter(topic => {
    const label = [topic.title, topic.label, topic.project, ...topic.entities].filter(Boolean).join(' ').toLowerCase()
    return terms.some(term => label.includes(term))
  }).map(topic => topic.id)
  if (compare && QUOTE_PAIR.test(text)) {
    // Count *before* checking visibility. A missing/private third quote must not
    // make a pair seem unique. Never use two unrelated numbers as quotes.
    const quoted = [...new Set(lines.filter(line => line.role === 'user' && QUOTE.test(line.text)).map(line => line.topicId))]
    const candidates = named.filter(id => quoted.includes(id))
    const pair = candidates.length >= 2 ? candidates : named.every(id => id === decision.contextId) ? quoted : []
    if (pair.length !== 2 || pair.some(id => !id || id === decision.contextId || decision.alternateIds?.includes(id) || !allowed(id))) return []
    const order = related.filter(id => pair.includes(id))
    return order.length === 2 ? order : pair.reverse()
  }
  // A model can nominate a source. It cannot turn a bare candidate, a switch or a
  // matching code into consent. A named source or a real pointer is required too.
  if (deictic && preceding && decision.contextId !== preceding &&
    !/刚才|那几天|上(?:一)?[条句段版]|这段|那段|同款|同样|一样|\b(?:those|that|same|just|above)\b/i.test(text)
    && named.includes(decision.contextId ?? '') && named.every(id => id === decision.contextId)) return []
  const nominated = related.filter(id => named.includes(id) || (deictic && id === preceding))
  const sources = nominated.length ? nominated : deictic && preceding ? [preceding]
    : named.filter(id => id !== decision.contextId)
  if ((compare ? sources.length < 2 : sources.length !== 1) || sources.length > 3) return []
  const others = sources.filter(id => id !== decision.contextId)
  return others.every(id => !decision.alternateIds?.includes(id) && allowed(id)) ? others : []
}

export function resolveReferences(text: string, decision: Decision, lines: SourceLine[], topics: ContextDescriptor[],
  allowed: (topicId: string) => boolean): TurnReference[] {
  const fields = requestedFields(text)
  if (!fields.length) return []
  const refs: TurnReference[] = []
  for (const id of referenceTopics(text, decision, lines, topics, allowed)) {
    const own = lines.filter(line => line.topicId === id)
    for (const field of fields) {
      const selected = selectReference(own, field)
      if (!selected) return []
      refs.push(selected)
    }
  }
  return refs
}

export function referenceText(refs: TurnReference[]): string {
  const labels: Record<Field, string> = { dates: '日期', amount: '金额', budget: '预算', identifier: '编号', color: '色值',
    url: '链接', passage: '原文', format: '版式（仅结构）' }
  return refs.map(ref => JSON.stringify({ topicId: ref.topicId, field: labels[ref.field], value: ref.value })).join('\n')
}
