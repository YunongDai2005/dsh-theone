import { Context } from '@deepseek-ai/cordis'
import DefaultModel from '@deepseek-ai/dsh-agent-default-model'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import { installModelSelection, type Agent, type ModelSelection } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import LlmRuntime, { LlmAdapter, createUserMessage, resolveRetryPolicy } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import * as Session from '@deepseek-ai/dsh-session'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import Tools from '@deepseek-ai/dsh-tools'
import * as Persistence from '@deepseek-ai/dsh-session-persistence-jsonl'
import SessionQuery from '@deepseek-ai/dsh-session-query-sqlite'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import type { HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import TheOne from '../src/index.ts'
import type { Config } from '../src/index.ts'

/** The shared /api handler, called as the owner (the browser Peer), as DSH's own UI calls it. */
export function peered(connection: HostConnectionService) {
  const handler = connection.createSharedFetchHandler('/api')
  return { requestBodyMode: handler.requestBodyMode.bind(handler), fetch: (request: Request) => handler.fetch(request, connection.browserPeer) }
}

export const contextsPath = fileURLToPath(new URL('../fixtures/contexts.json', import.meta.url))

export function* textResponse(text: string): Generator<StreamChunk> {
  yield { type: 'block-start', index: 0, blockType: 'text' }
  yield { type: 'text-delta', index: 0, text }
  yield { type: 'block-end', index: 0, block: { type: 'text', text } }
  yield { type: 'usage', usage: { inputTokens: 10, outputTokens: text.length } }
  yield { type: 'finish', reason: { kind: 'stop' } }
}

/** Only the model is simulated. Session, loop, persistence and query are production DSH. */
export class FixtureModel extends LlmAdapter {
  requests: GenerateOptions[] = []
  behavior?: (options: GenerateOptions) => AsyncIterable<StreamChunk>
  override providerRetryPolicy() { return resolveRetryPolicy({ mode: 'normal', maxRetries: 0 }, 'fixture.retry') }
  override async resolveModel(provider: string, model: string) { return { provider, id: model, name: model } }
  override async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    this.requests.push(options)
    if (this.behavior) { yield* this.behavior(options); return }
    const descriptor = [...options.messages].reverse().find(message => message.role === 'user' && 'source' in message && message.source?.kind === 'theone-context')
    if (!descriptor || !('source' in descriptor) || descriptor.source?.kind !== 'theone-context') throw new Error('Descriptor absent from first worker request')
    yield* textResponse(`模拟回答：${descriptor.source.contextId}`)
  }
}

export async function harness(root: string, model = new FixtureModel(), options: { databasePath?: string | null; descriptorPath?: string; compression?: 'none' | 'zstd'; queryPath?: string; routerMode?: 'rules' | 'llm'; autoModel?: boolean; defaultProvider?: string; historyCatalog?: boolean; cwd?: string; theoneConfig?: Partial<Config> } = {}) {
  const ctx = new Context()
  try {
    await ctx.plugin(LlmRuntime)
    // The packed-plugin matrix also runs this harness on DSH 0.2, where
    // the store and session data provider lived in dsh-session.
    const legacy = 'default' in Session ? Session.default as typeof import('@deepseek-ai/dsh-session-store').default : undefined
    const SessionStore = legacy ?? (await import('@deepseek-ai/dsh-session-store')).default
    await ctx.plugin(SessionStore)
    const persistence = 'default' in Persistence ? Persistence.default as typeof Persistence : Persistence
    await ctx.plugin(persistence, { root: join(root, 'sessions'), compression: options.compression ?? 'none' })
    if (!legacy) await ctx.plugin((await import('@deepseek-ai/dsh-session-data-persisted')).default)
    await ctx.plugin(SessionProjectionRegistry)
    await ctx.plugin(SystemPrompt, { includeHarnessIdentity: false, includeRuntimeContext: false, personaPrefix: 'Test assistant.' })
    await ctx.plugin(Tools)
    // Newer hosts mount their tool executor separately from the registry.
    if ('setRoot' in ctx.tools) {
      await ctx.plugin(await import('@deepseek-ai/dsh-tool-registry-native'))
    } else if ('setExecutor' in ctx.tools) {
      const nativeExecutor = '@deepseek-ai/dsh-tool-executor-native'
      await ctx.plugin(await import(nativeExecutor))
    }
    await ctx.plugin(AgentRegistry)
    await ctx.plugin(SessionQuery, { path: options.queryPath ?? join(root, 'fts.db') })
    await ctx.plugin(AgentLoop)
    ctx.llm.registerAdapter(['fixture'], model)
    await ctx.plugin(DefaultModel, { provider: options.defaultProvider ?? 'fixture', model: options.defaultProvider === 'theone' ? 'gateway' : 'fixture' })
    await ctx.plugin(TheOne, {
      databasePath: options.databasePath === null ? undefined : options.databasePath ?? join(root, 'contexts.db'), contextsPath: options.descriptorPath ?? contextsPath, gatewayKey: 'test-gateway',
      historyCatalog: options.historyCatalog ?? false,
      routerMode: options.routerMode ?? 'rules',
      workerProvider: options.autoModel ? undefined : 'fixture', workerModel: options.autoModel ? undefined : 'fixture', maxDescriptorChars: 4000, maxResponseChars: 100000,
      // Topic cards add a background model call; tests that count calls opt in where they need them.
      topicCards: false,
      ...options.theoneConfig,
    })
    const gateway = (await ctx.agents.create({
      sessionId: SessionId(randomUUID()), agentOptions: { provider: 'theone', model: 'gateway' },
      ...(options.cwd ? { meta: { cwd: options.cwd } } : {}),
    })).agent
    return { ctx, gateway, model, close: () => ctx.fiber.dispose() }
  } catch (error) { await ctx.fiber.dispose(); throw error }
}

// Exercise the host's own Web-selection API on each side of DSH's migration.
export async function selectableChat(ctx: Context) {
  const ref = { current: { provider: 'theone', model: 'gateway' } as ModelSelection, assembled: undefined }
  const { agent } = await ctx.agents.create({
    sessionId: SessionId(randomUUID()), agentOptions: { provider: 'fixture', model: 'fixture' },
    setup(scope, agent) {
      if (agent.model) {
        installModelSelection(scope)
        agent.model.select(ref.current)
      } else {
        const install: (ctx: Context, selection: typeof ref) => void = installModelSelection
        install(scope, ref)
      }
    },
  })
  return { agent, select(choice: ModelSelection) {
    if (agent.model) agent.model.select(choice)
    else ref.current = choice
  } }
}

export async function ask(agent: Agent, text: string) {
  const input = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] })
  const offset = agent.session.snapshotEvents().length
  agent.followup(input)
  await agent.whenIdle()
  const events = agent.session.snapshotEvents().slice(offset)
  const output = events.flatMap(event => event.type === 'assistant/message'
    ? event.data.message.content.flatMap(block => block.type === 'text' ? [block.text] : []) : []).join('')
  const end = events.findLast(event => event.type === 'turn/end')
  return { input, output, events, end }
}
