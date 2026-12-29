import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ContextStore } from '../src/store.ts'
import { harness } from './harness.ts'
import type { EditableSettings } from '../src/settings-types.ts'

test('main chat picking TheOne leaves the user’s default model as it was', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-default-model-'))
  const app = await harness(root)
  try {
    // DSH saves every session's model choice as the default; stand in for its profile write.
    let saved = { provider: 'deepseek', model: 'deepseek-v4' }
    const service = app.ctx.agentDefaultModel as unknown as { currentSelection(): typeof saved; saveSelection(next: typeof saved): Promise<void> }
    service.currentSelection = () => ({ ...saved })
    service.saveSelection = async next => { saved = { provider: next.provider, model: next.model } }

    app.ctx.theone.holdDefaultModel()
    await service.saveSelection({ provider: 'theone', model: 'gateway' }) // what DSH does for main chat
    await app.ctx.theone.restoreDefaultModel()
    assert.deepEqual(saved, { provider: 'deepseek', model: 'deepseek-v4' })

    // A default the user set to TheOne themselves is not changed.
    saved = { provider: 'theone', model: 'gateway' }
    app.ctx.theone.holdDefaultModel()
    await app.ctx.theone.restoreDefaultModel()
    assert.deepEqual(saved, { provider: 'theone', model: 'gateway' })
    // Nothing held, nothing restored.
    await app.ctx.theone.restoreDefaultModel()
    assert.deepEqual(saved, { provider: 'theone', model: 'gateway' })
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('removed or turned off, TheOne switches a default left as TheOne back to the model behind it', { timeout: 30000 }, async () => {
  const { writeFile } = await import('node:fs/promises')
  const root = await mkdtemp(join(tmpdir(), 'theone-release-default-'))
  const app = await harness(root)
  try {
    let saved = { provider: 'theone', model: 'gateway' }
    const service = app.ctx.agentDefaultModel as unknown as { currentSelection(): typeof saved; saveSelection(next: typeof saved): Promise<void> }
    service.currentSelection = () => ({ ...saved })
    service.saveSelection = async next => { saved = { provider: next.provider, model: next.model } }
    const theone = app.ctx.theone as unknown as { selectedInProfile(dir: string | undefined): boolean; releaseDefaultModel(): Promise<void>; store: ContextStore }

    // DSH takes a removed or turned-off bundle out of the profile's list before stopping it; a reload leaves it in.
    const manifest = (bundles: string[]) => writeFile(join(root, 'package.json'), JSON.stringify({ dsh: { profile: { bundles } } }))
    await manifest(['@deepseek-ai/dsh-base', 'dsh-theone'])
    assert.equal(theone.selectedInProfile(root), true)
    await manifest(['@deepseek-ai/dsh-base'])
    assert.equal(theone.selectedInProfile(root), false)
    // Without a readable profile list nothing counts as removed.
    assert.equal(theone.selectedInProfile(undefined), true)
    assert.equal(theone.selectedInProfile(join(root, 'missing')), true)

    theone.store.rememberModel('test-gateway', { provider: 'deepseek', model: 'deepseek-v4' })
    await theone.releaseDefaultModel()
    assert.deepEqual(saved, { provider: 'deepseek', model: 'deepseek-v4' })
    // An older "TheOne · <model>" default goes back to that model; a default that is not TheOne stays.
    saved = { provider: 'theone', model: 'via:fixture/small' }
    await theone.releaseDefaultModel()
    assert.deepEqual(saved, { provider: 'fixture', model: 'small' })
    await theone.releaseDefaultModel()
    assert.deepEqual(saved, { provider: 'fixture', model: 'small' })
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('one-time repairs run once', () => {
  const store = new ContextStore(':memory:')
  try {
    assert.equal(store.markOnce('default-model-restored'), true)
    assert.equal(store.markOnce('default-model-restored'), false)
  } finally { store.close() }
})

test('TheOne lists only the sessions it made: main chats and topic sessions, never the user’s own', () => {
  const store = new ContextStore(':memory:')
  try {
    store.seed([{ id: 'ctx_a', title: 'A', summary: 'A', entities: [], keywords: [], lastState: '' }])
    store.rememberGateway('default', 'main-chat')
    // An ordinary chat of the user's that picked TheOne as its model is routed, but stays theirs.
    store.plan('m1', 'users-own-chat', 'default', { action: 'MOUNT', contextId: 'ctx_a', reason: 'test' })
    const owned = store.ownedSessionIds()
    assert.ok(owned.includes('main-chat'))
    assert.ok(owned.includes(store.contexts()[0].workingSessionId))
    assert.ok(!owned.includes('users-own-chat'))
    assert.equal(owned.length, 2)
  } finally { store.close() }
})

test('off and on again: only TheOne’s own sessions go to the archive, and only those it put there come back', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-stow-'))
  const app = await harness(root, undefined, { theoneConfig: { hideTopicSessions: true } })
  try {
    const theone = app.ctx.theone as unknown as {
      store: ContextStore
      stowOwnSessions(registry: unknown): Promise<void>
      unstowOwnSessions(registry: unknown): Promise<void>
    }
    const store = theone.store
    store.rememberGateway('default', 'main-chat')
    const topicSession = store.contexts()[0].workingSessionId
    // The user archived one of their own chats; TheOne's topic session happens to be out.
    const archived = new Set(['users-archived-chat'])
    const calls: string[] = []
    const registry = {
      get archivedSessionIds() { return [...archived] },
      async archiveSession(id: string) { calls.push(`archive ${id}`); archived.add(id) },
      async unarchiveSession(id: string) { calls.push(`unarchive ${id}`); archived.delete(id) },
    }
    await theone.stowOwnSessions(registry)
    assert.ok(archived.has('main-chat') && archived.has(topicSession))
    assert.ok(!calls.some(call => call.includes('users-archived-chat')))

    await theone.unstowOwnSessions(registry)
    // Main chat is back out; the topic session stays archived until it answers; the user's chat is untouched.
    assert.ok(!archived.has('main-chat'))
    assert.ok(archived.has(topicSession))
    assert.ok(archived.has('users-archived-chat'))
    assert.ok(!calls.includes('unarchive users-archived-chat'))
    assert.ok(store.stowedSessionIds().includes(topicSession))
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('visible sessions are not auto-archived; disabling hiding restores only plugin-stowed sessions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-visible-'))
  const app = await harness(root, undefined, { theoneConfig: { hideTopicSessions: false } })
  try {
    const service = app.ctx.theone as unknown as {
      ownArchive: unknown
      stowOwnSessions(registry: unknown): Promise<void>
      unstowOwnSessions(registry: unknown): Promise<void>
      stowWhenIdle(id: string): void
      applySettings(values: EditableSettings, descriptors: []): Promise<void>
    }
    const store = app.ctx.theone.store
    const id = store.contexts()[0].workingSessionId
    const archived = new Set(['users-archived-chat'])
    const registry = {
      get archivedSessionIds() { return [...archived] },
      async archiveSession(id: string) { archived.add(id) },
      async unarchiveSession(id: string) { archived.delete(id) },
    }
    service.ownArchive = registry
    service.stowWhenIdle(id)
    await service.stowOwnSessions(registry)
    assert.deepEqual([...archived], ['users-archived-chat'])
    archived.add(id); store.markStowed(id, true)
    await service.unstowOwnSessions(registry)
    assert.deepEqual([...archived], ['users-archived-chat'])
    assert.deepEqual(store.stowedSessionIds(), [])
    // Once old automatic archives have been migrated, manual archives stay put.
    archived.add(id)
    await service.unstowOwnSessions(registry)
    assert.ok(archived.has(id))
    archived.delete(id)
    const values = (await app.ctx.theone.settingsSnapshot()).savedValues
    await service.applySettings({ ...values, hideTopicSessions: true }, [])
    service.stowWhenIdle(id)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.ok(archived.has(id))
    await service.applySettings({ ...values, hideTopicSessions: false }, [])
    assert.deepEqual([...archived], ['users-archived-chat'])
  } finally { await app.close(); await rm(root, { recursive: true, force: true }) }
})

test('every browser continues the same main chat: the one used last', () => {
  const store = new ContextStore(':memory:')
  try {
    assert.equal(store.latestGateway('default'), undefined)
    store.seed([{ id: 'ctx_a', title: 'A', summary: 'A', entities: [], keywords: [], lastState: '' }])
    store.rememberGateway('default', 'used-chat')
    store.plan('m1', 'used-chat', 'default', { action: 'MOUNT', contextId: 'ctx_a', reason: 'test' })
    // A browser opened later created an empty one; the chat with messages still wins.
    store.rememberGateway('default', 'empty-chat')
    assert.equal(store.latestGateway('default'), 'used-chat')
    store.plan('m2', 'empty-chat', 'default', { action: 'MOUNT', contextId: 'ctx_a', reason: 'test' })
    assert.equal(store.latestGateway('default'), 'empty-chat')
    assert.equal(store.latestGateway('other-key'), undefined)
  } finally { store.close() }
})
