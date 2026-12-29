import type { Context } from '@deepseek-ai/cordis'
import { installModelSelection, type Agent, type ModelSelection } from '@deepseek-ai/dsh-agent'
import { LlmError, type LlmFailure } from '@deepseek-ai/dsh-llm'

// DSH 0.2.1 and earlier keep the mutable selection outside the Agent.
// A WeakMap lets the legacy reference go when a topic closes or is replaced.
type LegacySelection = { current: ModelSelection; assembled: undefined }
const legacySelections = new WeakMap<Agent, LegacySelection>()

export function hasAgentModel(agent: Agent): boolean {
  return typeof agent.model?.select === 'function' && typeof agent.model.current === 'function'
}

export function installWorkerModel(ctx: Context, agent: Agent, choice: ModelSelection): void {
  if (hasAgentModel(agent)) {
    installModelSelection(ctx)
    // A resumed Session's last header takes precedence over new AgentOptions.
    selectWorkerModel(agent, choice)
    return
  }
  const ref = { current: choice, assembled: undefined }
  legacySelections.set(agent, ref)
  const installLegacy: (scope: Context, selection: LegacySelection) => void = installModelSelection
  installLegacy(ctx, ref)
}

export function selectWorkerModel(agent: Agent, choice: ModelSelection): void {
  const ref = legacySelections.get(agent)
  if (ref) { ref.current = choice; return }
  const previous = agent.model.current()
  if (previous?.provider !== choice.provider || previous.model !== choice.model || previous.reasoningEffort !== choice.reasoningEffort) {
    agent.model.select(choice)
  }
}

type Retry = { kind: 'retry' } | undefined
type LegacyRecovery = {
  on(event: 'agent/request-error', handler: (payload: { agent: Agent; failure: LlmFailure }, next: () => Promise<Retry>) => Promise<Retry>, options: { prepend: boolean }): unknown
}

/** Each loop dispatches one of these two waterfalls. Success and cancellation must pass through. */
export function onWorkerRetry(ctx: Context, shouldRetry: (agent: Agent, code: string) => boolean): void {
  ctx.on('agent/request-finish', async ({ agent, reason }, next) => {
    if (reason.kind === 'error' && shouldRetry(agent, reason.failure.code)) return { kind: 'retry' as const }
    return next()
  }, { prepend: true })
  const legacy = ctx as Context & LegacyRecovery
  legacy.on('agent/request-error', async ({ agent, failure }, next) => {
    if (shouldRetry(agent, failure.code)) return { kind: 'retry' as const }
    return next()
  }, { prepend: true })
}

/** Re-raise provider-specific codes with the sanitized message on either error API. */
export function workerFailure(failure: LlmFailure): LlmError {
  if (typeof LlmError.fromFailure === 'function') return LlmError.fromFailure(failure)
  const LegacyError = LlmError as new (message: string, code: string, options: LlmFailure) => LlmError
  return new LegacyError(failure.message, failure.code, failure)
}
