import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import { en, zh, type TheOneLocaleKey } from '../src/client-locales.ts'
import { newsPictures } from '../src/client-tour.ts'
import { ContextStore } from '../src/store.ts'
import { TOUR_EDITION } from '../src/whats-new.ts'
import { harness, peered } from './harness.ts'

test('each tour illustration has a title and an explanation in both locales', () => {
  const slides = Object.keys(newsPictures) as (keyof typeof newsPictures)[]
  assert.ok(slides.length > 0)
  const expected: TheOneLocaleKey[] = slides.flatMap(key =>
    [`setup.new.${key}`, `setup.new.${key}Hint`] as const).sort()
  for (const [language, copy] of Object.entries({ en, zh })) {
    for (const key of expected) assert.ok(copy[key]?.trim(), language + ' ' + key)
    assert.deepEqual(Object.keys(copy).filter(key => key.startsWith('setup.new.')).sort(), expected)
  }
})

async function host(root: string) {
  const app = await harness(root, undefined, { theoneConfig: { notices: false } })
  const handler = peered(new HostConnectionService(app.ctx, []))
  await new Promise<void>(resolve => setImmediate(resolve))
  const url = 'http://dsh.internal/api/theone/whats-new'
  const read = async () => {
    const response = await handler.fetch(new Request(url))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return (await response.json()).pending as string | null
  }
  const claim = (edition: string = TOUR_EDITION) => handler.fetch(new Request(url, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ edition }),
  }))
  return { read, claim, store: app.ctx.theone.store, close: () => app.close() }
}

test('a fresh installation stays quiet, including after the first restart', async () => {
  const root = await mkdtemp(join(tmpdir(), 'theone-news-new-'))
  try {
    // An empty file can predate the first launch. It isn't a previous installation.
    await writeFile(join(root, 'contexts.db'), '')
    for (let i = 0; i < 2; ++i) {
      const app = await host(root)
      try {
        assert.equal(await app.read(), null)
        assert.deepEqual(await (await app.claim()).json(), { show: false })
      } finally { await app.close() }
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})

for (const previous of ['no setup', 'setup skipped', 'old tour seen', '0.6.1 tour seen']) {
  test(`upgrade from ${previous}: one visible client wins, no preferences are changed`, { timeout: 30000 }, async () => {
    const root = await mkdtemp(join(tmpdir(), 'theone-news-upgrade-'))
    try {
      // 0.6.0 could leave only a catalog. 0.6.1 tracked its tour separately
      // from both setup and the older cluster introduction.
      const before = new ContextStore(join(root, 'contexts.db'))
      if (previous === 'setup skipped' || previous === 'old tour seen') before.dismissNotice('theone-setup-1')
      if (previous === 'old tour seen') {
        before.dismissNotice('theone-news-cluster')
        before.setCatalogConsent('declined')
      }
      if (previous === '0.6.1 tour seen') before.markOnce('whats-new:0.6.1')
      const consent = before.catalogConsent()
      const dismissed = before.dismissedNotices()
      before.close()
      const app = await host(root)
      try {
        assert.equal(await app.read(), TOUR_EDITION)
        assert.equal((await app.claim('0.6.1')).status, 400)
        assert.equal(await app.read(), TOUR_EDITION)
        const requests = await Promise.all([app.claim(), app.claim(), app.claim()])
        const results = await Promise.all(requests.map(response => response.json()))
        assert.equal(results.filter(result => result.show).length, 1)
        assert.equal(await app.read(), null)
        assert.equal(app.store.hasFlag('whats-new:0.6.1'), previous === '0.6.1 tour seen')
        assert.deepEqual(app.store.dismissedNotices(), dismissed)
        assert.equal(app.store.settings('test-gateway'), undefined)
        assert.equal(app.store.catalogConsent(), consent)
      } finally { await app.close() }
      const restarted = await host(root)
      try {
        assert.equal(await restarted.read(), null)
        assert.deepEqual(await (await restarted.claim()).json(), { show: false })
        assert.equal(restarted.store.hasFlag('whats-new:0.6.1'), previous === '0.6.1 tour seen')
        assert.equal(restarted.store.catalogConsent(), consent)
      }
      finally { await restarted.close() }
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}
