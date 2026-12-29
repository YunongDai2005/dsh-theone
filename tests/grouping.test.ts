import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ContextStore } from '../src/store.ts'

const topic = (id: string, title: string) => ({ id, title, summary: title, entities: [], keywords: [], lastState: '' })
const groupOf = (store: ContextStore, id: string) => store.groups().find(group => group.contextIds.includes(id))?.title

test('neither a reference nor a common project grants a new topic workspace membership', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([topic('thesis', '开题报告'), topic('app', '发票导出'), topic('dinner', '晚饭')])
    store.moveTopic('thesis', { title: '论文' })
    store.moveTopic('app', { title: '发票项目' })
    // Draws on the thesis topic: stays independent.
    const drawn = store.plan('m1', 'chat', 'default', { action: 'CREATE', title: '文献综述', reason: 'x', relatedIds: ['dinner', 'thesis'] })
    assert.equal(groupOf(store, drawn.decision.contextId!), undefined)
    // Works in the same project folder as the invoice topic: still independent.
    store.plan('m0', 'chat', 'default', { action: 'CREATE', title: '发票 PDF', reason: 'x', folder: '/work/invoice' })
    const first = store.contexts().find(context => context.title === '发票 PDF')!
    store.moveTopic(first.id, { title: '发票项目' })
    const sameFolder = store.plan('m2', 'chat', 'default', { action: 'CREATE', title: '发票邮件', reason: 'x', folder: '/work/invoice' })
    assert.equal(groupOf(store, sameFolder.decision.contextId!), undefined)
    // Nothing to go by: left for the user, never guessed.
    const alone = store.plan('m3', 'chat', 'default', { action: 'CREATE', title: '周末爬山', reason: 'x' })
    assert.equal(groupOf(store, alone.decision.contextId!), undefined)
    // Existing manual membership controls still work.
    store.moveTopic(drawn.decision.contextId!, { title: '论文' })
    assert.equal(groupOf(store, drawn.decision.contextId!), '论文')
    store.moveTopic(drawn.decision.contextId!, null)
    assert.equal(groupOf(store, drawn.decision.contextId!), undefined)
  } finally { store.close() }
})
