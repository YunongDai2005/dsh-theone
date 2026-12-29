import { installModelSelection } from '@deepseek-ai/dsh-agent';
import { LlmError } from '@deepseek-ai/dsh-llm';
const legacySelections = new WeakMap();
export function hasAgentModel(agent) {
    return typeof agent.model?.select === 'function' && typeof agent.model.current === 'function';
}
export function installWorkerModel(ctx, agent, choice) {
    if (hasAgentModel(agent)) {
        installModelSelection(ctx);
        // A resumed Session's last header takes precedence over new AgentOptions.
        selectWorkerModel(agent, choice);
        return;
    }
    const ref = { current: choice, assembled: undefined };
    legacySelections.set(agent, ref);
    const installLegacy = installModelSelection;
    installLegacy(ctx, ref);
}
export function selectWorkerModel(agent, choice) {
    const ref = legacySelections.get(agent);
    if (ref) {
        ref.current = choice;
        return;
    }
    const previous = agent.model.current();
    if (previous?.provider !== choice.provider || previous.model !== choice.model || previous.reasoningEffort !== choice.reasoningEffort) {
        agent.model.select(choice);
    }
}
/** Each loop dispatches one of these two waterfalls. Success and cancellation must pass through. */
export function onWorkerRetry(ctx, shouldRetry) {
    ctx.on('agent/request-finish', async ({ agent, reason }, next) => {
        if (reason.kind === 'error' && shouldRetry(agent, reason.failure.code))
            return { kind: 'retry' };
        return next();
    }, { prepend: true });
    const legacy = ctx;
    legacy.on('agent/request-error', async ({ agent, failure }, next) => {
        if (shouldRetry(agent, failure.code))
            return { kind: 'retry' };
        return next();
    }, { prepend: true });
}
/** Re-raise provider-specific codes with the sanitized message on either error API. */
export function workerFailure(failure) {
    if (typeof LlmError.fromFailure === 'function')
        return LlmError.fromFailure(failure);
    const LegacyError = LlmError;
    return new LegacyError(failure.message, failure.code, failure);
}
