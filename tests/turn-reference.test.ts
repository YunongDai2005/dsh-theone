import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestedFields, requestsFact, selectReference, resolveReferences, separateDeliverable, type SourceLine } from '../src/turn-reference.ts'
import { namedReturn } from '../src/routing-view.ts'
import { routingPayload } from '../src/llm-router.ts'
import { destinationProject, operationTarget } from '../src/workspace-folders.ts'
import type { Decision } from '../src/types.ts'

const user = (text: string, topicId = 'A', messageId = 'm1'): SourceLine => ({ topicId, messageId, text, role: 'user' })
const reply = (text: string, topicId = 'A'): SourceLine => ({ ...user(text, topicId), role: 'assistant' })
const topic = (id: string, title: string) => ({ id, title, keywords: [], entities: [], summary: '', lastState: '' })
const topics = [topic('A', '长江游轮'), topic('B', '公关文案'), topic('C', '远洋游艇')]
const use: Decision = { action: 'SWAP', contextId: 'B', relatedIds: ['A'], reason: 'test' }
const allowed = () => true

test('a new draft gets one date range, never the title, destination, amount, or a proposed replacement', () => {
  const lines = [reply('建议改到 11 月 3 日'), user('酒店每晚 480'), user('5 月 12 到 15 日去大理，预算六千。', 'A', 'origin')]
  for (const text of ['帮我用那几天写条请假消息。', '那些日期用于写一份通知', '日期和我一样，另做一份行程']) {
    const refs = resolveReferences(text, use, lines, topics, allowed)
    assert.deepEqual(refs, [{ messageId: 'origin', topicId: 'A', field: 'dates', value: '5 月 12 到 15 日' }])
  }
  for (const proposed of [
    { action: 'KEEP', contextId: 'A', reason: 'ongoing' } as Decision,
    { action: 'CREATE', title: '去大理请假', label: '大理游', reason: 'fresh', relatedIds: ['A'] } as Decision,
  ]) {
    const draft = separateDeliverable('帮我用那几天写条请假消息。', proposed, topics, 'A')
    assert.equal(draft.action, 'CREATE')
    assert.equal(draft.title, '请假消息')
    assert.equal(draft.localTitle, true)
    assert.equal(draft.label, undefined)
    assert.ok(draft.relatedIds?.includes('A'))
  }
  assert.equal(separateDeliverable('用那几天更新原来的计划', use, topics, 'A'), use)
})

test('a subject derived from a reference keeps its origin when no artifact name is available', () => {
  const message = 'Use those dates for the fundraiser'
  const original: Decision = { action: 'CREATE', title: 'Schedule', reason: 'fresh', relatedIds: ['A'], historyIndependent: false }
  const draft = separateDeliverable(message, original, topics, 'A')
  assert.equal(draft.title, message)
  assert.equal(draft.localTitle, true)
  assert.equal(draft.historyIndependent, false)
  const candidate = { ...topic('D', draft.title), localTitle: draft.localTitle }
  assert.equal(routingPayload({ text: 'Unrelated', contexts: [candidate] }).contexts[0].title, '…')
})

test('a trailing condition alone cannot authorize copying private data across topics', () => {
  const lines = [user('7月6日至9日，预算 4900 元。编号 KJ-701。')]
  for (const text of ['写一张值班通知，就那几天。', '帮我写张请假条，就那几天。', 'Draft a time-off request for those days.',
    'Make a budget report for those dates.']) {
    assert.deepEqual(resolveReferences(text, use, lines, topics, allowed), [], text)
  }
  for (const text of ['刚才讲完了，写一份预算说明。', '刚才讲完了，写份预算说明。', '那几天聊过什么？', '帮我写一份简单的报告，不要用那几天。', '写张便条，别写那几天。', '上次写的通知有日期吗？',
    '写一张通知，那几天不行。', '写张通知，那个预算有问题。', '写个预算报告，那个新日期。',
    'Did we draft a letter for those dates?', 'Draft a request without those dates.', 'Write a budget report for next year.'])
    assert.deepEqual(resolveReferences(text, use, lines, topics, allowed), [], text)
})

test('currency and dates are bounded and multilingual. Ambiguity, retraction and secrets stop a lookup', () => {
  assert.equal(selectReference([user('May 9–11, 2028, budget $2,600')], 'dates')?.value, 'May 9–11, 2028')
  assert.equal(selectReference([user('May 9–11, 2028, budget $2,600')], 'budget')?.value, '$2,600')
  assert.equal(selectReference([user('报价为 650 元，预算三千。')], 'amount')?.value, '650 元')
  assert.equal(selectReference([user('报价为 650 元，预算三千。')], 'budget')?.value, '三千')
  assert.equal(selectReference([user('品牌色是 #DE12F0，配什么底色？')], 'color')?.value, '#DE12F0')
  assert.equal(selectReference([user('品牌色 #234 和 #abf'), user('之前是 #111')], 'color'), undefined)
  assert.equal(selectReference([user('5月1日或5月3日'), user('4月5日')], 'dates'), undefined)
  assert.equal(selectReference([user('报价 600 或 800 元'), user('报价 300 元')], 'amount'), undefined)
  assert.equal(selectReference([user('原报价作废'), user('报价八千')], 'amount'), undefined)
  assert.equal(selectReference([user('价格改为 615'), user('价格 700')], 'amount')?.value, '615')
  assert.equal(selectReference([user('https://example.org/page?apikey=sensitive')], 'url'), undefined)
  assert.equal(selectReference([user('编号是 YX-221，密钥 abc')], 'identifier'), undefined)
  assert.equal(selectReference([user('编号是 YX-221，备注红色')], 'identifier')?.value, 'YX-221')
  assert.equal(selectReference([user('假设预算 4500 元')], 'budget'), undefined)
  assert.equal(selectReference([user('预算 4500 元？')], 'budget'), undefined)
})

test('a shared topic, same literal, or a routing alternative grants no access', () => {
  const lines = [user('订单号 QP-908；主色 #AB3199')]
  for (const text of ['我也有订单号 QP-908', '聊一下主色', '别参考刚才的主色', 'Start from scratch without the previous color']) {
    assert.deepEqual(resolveReferences(text, use, lines, topics, allowed), [])
  }
  for (const query of ['回到公关文案，之前的订单号是多少？', '之前的验收编号和抽样数量分别是多少？',
    'Which order number did I give you last time?', 'I want the previous order number from this project.']) {
    assert.deepEqual(resolveReferences(query, use, lines, topics, allowed), [])
  }
  const text = '把刚才的主色用到文案'
  for (const decision of [{ ...use, aside: true }, { ...use, alternateIds: ['A'] }, { ...use, correctionOf: 'msg' }]) {
    assert.deepEqual(resolveReferences(text, decision, lines, topics, allowed), [])
  }
  assert.deepEqual(resolveReferences(text, use, lines, topics, () => false), [])
  assert.deepEqual(resolveReferences(text, use, [user('主色 #FFF', 'blocked'), ...lines], topics, id => id !== 'blocked'), [])
  assert.deepEqual(resolveReferences(text, use, lines, topics, allowed).map(ref => ref.value), ['#AB3199'])
})

test('named comparisons require the requested sources and no extra fields', () => {
  const lines = [user('报价 550 元，预算 8000 元', 'C'), user('报价 260 元，单号 PX-331', 'A')]
  const text = '对比长江游轮和远洋游艇两份报价'
  const choose = { ...use, relatedIds: ['C','A'] }
  assert.deepEqual(resolveReferences(text, choose, lines, topics, allowed).map(r => r.value), ['550 元', '260 元'])
  assert.deepEqual(resolveReferences(text, choose, lines, topics, id => id === 'C'), [])
  assert.deepEqual(resolveReferences(text, choose, lines.slice(0, 1), topics, allowed), [])
  assert.deepEqual(resolveReferences('请参考报价，帮我做一个表', choose, lines, topics, allowed), [])
})

test('borrowing the format strips text. Quoting requires a direct request for visible prose', () => {
  const lines = [reply('## 一份资料\n- 序列号 LM-42007\n- 红色'), user('不要外传 Z-145')]
  assert.deepEqual(requestedFields('把上一段改成英文邮件'), ['passage'])
  assert.deepEqual(requestedFields('沿用刚才的结构做一份报告'), ['format'])
  assert.deepEqual(requestedFields('用一下这个'), [])
  assert.equal(selectReference(lines, 'format')?.value, '## …\n- …\n- …')
  assert.equal(selectReference(lines, 'passage')?.value, lines[0].text)
  assert.equal(selectReference([reply('x'.repeat(3000))], 'passage'), undefined)
  assert.equal(selectReference([user('private')], 'passage'), undefined)
})

test('router keeps local matches but not private fields, old transcripts or unmentioned folders', () => {
  const secret = 'CUSTOMER-HIDDEN-482017'
  const contexts = [{ ...topic('A', '秋季旅行'), summary: secret, keywords: ['山谷民宿'], project: 'old-workspace' },
    { ...topic('B', '规划5月12至15日大理行程，预算六千'), lastState: '费用 14795 元' }]
  const payload = routingPayload({ text: '山谷民宿怎么订？', contexts, maskedTopics: new Set(['A']),
    recent: [{ role: 'user', text: secret }], running: { topicId: 'A', request: secret, progress: secret },
    projects: [{id:'p1',name:'old-workspace'}], corrections: [{rightId:'A',text: secret}],
    recheck: { previous: 'CREATE', contextId: 'A', terms: [secret] } })
  const raw = JSON.stringify(payload)
  assert.match(raw, /山谷民宿/)
  assert.match(raw, /大理行程/)
  assert.doesNotMatch(raw, /CUSTOMER|482017|old-workspace|秋季旅行|六千|14795|5月12/)
})

test('an explicitly named return must identify one topic, never a peer or a partial project path', () => {
  const dirs = [topic('A', '书店首页的品牌主色'), topic('B', '确认咖啡店首页品牌主色'), topic('C', 'site-old build')]
  assert.equal(namedReturn('回到咖啡店首页，之前定下的正式品牌色是什么？', dirs), 'B')
  assert.equal(namedReturn('说回书店首页。这周新通知定了吗？', dirs), 'A')
  assert.equal(namedReturn('Back to site-old, what is left?', dirs), 'C')
  for (const text of ['回到首页，原色是什么？', '回到咖啡店首页和书店首页，比较一下', '回到上一家，看看原图',
    '回到咖啡店首页，不对，改成书店', '回到咖啡店首页，给书店首页做个海报', 'Back to site, what is left?', '把咖啡店首页设成书店的颜色']) {
    assert.equal(namedReturn(text, dirs), undefined, text)
  }
  assert.equal(namedReturn('回到咖啡店首页，查看菜单', [...dirs,topic('D', '咖啡店首页新设计')]), undefined)
})

test('generic words in a past correction do not overrule a different named object or resurface a masked route', () => {
  const contexts = [topic('A', '书店首页品牌主色'), topic('B', '咖啡店首页品牌主色')]
  const corrections = [{ rightId: 'A', wrongId: 'B', text: '首页的品牌主色是什么？只回色号，不调用任何工具。' }]
  const show = (text: string, maskedTopics = new Set<string>()) => routingPayload({ text, maskedTopics, contexts, corrections, recent: [] }).corrections
  assert.equal(show('咖啡店原定的品牌主色是什么？只回原来的色号，不调用工具。'), undefined)
  assert.equal(show('首页的品牌主色是什么？', new Set(['A'])), undefined)
  assert.equal(show('首页的品牌主色是什么？', new Set(['B'])), undefined)
})

test('directory targeting requires positive, unambiguous destination evidence independent of the reference', () => {
  const a = { id: 'p1', name: 'site', path: '/work/site' }
  const b = { id: 'p2', name: 'site-old', path: '/work/site-old' }
  const candidates = [a,b]
  assert.equal(destinationProject('参考 site-old 的模板，改 site 的首页', candidates, 'p1', [b.path]), a)
  assert.equal(destinationProject('参考 site 的模板，改 site-old 的首页', candidates, 'p2', [a.path]), b)
  assert.equal(destinationProject('拿 site 的颜色做个新站', candidates, 'p1'), undefined)
  assert.equal(destinationProject('参考 /work/site 的样式', candidates, 'p1'), undefined)
  assert.equal(destinationProject('看看 /work/site-old 的问题', [a], 'p1'), undefined)
  assert.equal(destinationProject('改一下首页', candidates, 'p1'), undefined)
  assert.equal(destinationProject('改 site 和 site-old', candidates, 'p1'), undefined)
  assert.equal(destinationProject('改 site', [a,{...a,id:'p3',path:'/elsewhere/site'}], 'p1'), undefined)
  assert.equal(destinationProject('修改 /work/site 的首页', [a,{...a,id:'p3',path:'/elsewhere/site'}]), a)
  assert.notEqual(operationTarget('edit',{path:'a.txt'},'/work').identity, operationTarget('read',{path:'a.txt'},'/work').identity)
  assert.notEqual(operationTarget('send',{to:'alice'}).identity, operationTarget('send',{to:'bob'}).identity)
  assert.notEqual(operationTarget('edit',{file_path:'a'},'/work').identity, operationTarget('edit',{file_path:'b'},'/work').identity)
})

test('the destination, exclusions and output label do not add fields to a transfer', () => {
  for (const text of ['只用之前的日期写预算报告', '用刚才的日期写请假消息，预算别写', 'Use those dates to create a budget report',
    '参考刚才的日期写一份含价格的报告，不要提编号']) {
    assert.deepEqual(requestedFields(text), ['dates'], text)
  }
  assert.deepEqual(requestedFields('按刚才的格式写报价单'), ['format'])
  assert.deepEqual(requestedFields('沿用刚才的格式，写一份接驳通知，别带上清单里的原文。'), ['format'])
  assert.deepEqual(requestedFields('沿用刚才的格式，别用之前的历史资料'), [])
  assert.deepEqual(requestedFields('按原文翻译上段，别带上原文'), [])
  assert.deepEqual(requestedFields('请用刚才的日期和预算做一份计划书'), ['dates','budget'])
  assert.deepEqual(requestedFields('用上次的日期和预算写份通知，不提预算'), ['dates'])
  assert.deepEqual(requestedFields('用上次的日期和预算写份通知，两项都取消，不要引用历史'), [])
})

test('two unambiguous quotes start a comparison even if the router would work inside A', () => {
  const text = '两份报价比一下'
  const dest = separateDeliverable(text, { action: 'KEEP', contextId: 'A', reason: 'similar' }, topics, 'A')
  assert.equal(dest.action, 'CREATE')
  const quotes = [user('报价 300 元，验收编号 PX-789','C'), user('报价 880 元，预算七千', 'A')]
  const all = [...topics, topic('D', '两份报价比一下')]
  const decide = {...dest, contextId:'D'}
  assert.deepEqual(resolveReferences(text, decide, quotes, all, allowed).map(r => r.value).sort(), ['300 元','880 元'])
  for (const other of [user('报价900元','B'),user('报价还没定','B')]) {
    assert.deepEqual(resolveReferences(text, decide, [other, ...quotes], all, allowed), [])
  }
  assert.deepEqual(resolveReferences(text, decide, quotes, all, id => id !== 'A'), [])
  assert.deepEqual(resolveReferences(text, decide, quotes.slice(1), all, allowed), [])
  assert.deepEqual(resolveReferences(text, decide, [user('票价 420 元','B'), ...quotes.slice(1)], all, allowed), [])
})

test('saved fields obey the same positive request and exclusions as source text', () => {
  assert.ok(requestsFact('用刚才的预算做一份计划书', '预算'))
  assert.ok(requestsFact('用刚才的显存写一份方案', '显存'))
  assert.ok(!requestsFact('只用上次的日期写预算报告', '预算'))
  assert.ok(!requestsFact('沿用之前的格式，预算别写', '预算'))
  assert.ok(!requestsFact('用之前的格式写报价，不提显存', '显存'))
})
