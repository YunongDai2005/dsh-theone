import type { Context } from '@deepseek-ai/cordis';
import { type Agent, type ModelSelection } from '@deepseek-ai/dsh-agent';
import { LlmError, type LlmFailure } from '@deepseek-ai/dsh-llm';
export declare function hasAgentModel(agent: Agent): boolean;
export declare function installWorkerModel(ctx: Context, agent: Agent, choice: ModelSelection): void;
export declare function selectWorkerModel(agent: Agent, choice: ModelSelection): void;
/** Each loop dispatches one of these two waterfalls. Success and cancellation must pass through. */
export declare function onWorkerRetry(ctx: Context, shouldRetry: (agent: Agent, code: string) => boolean): void;
/** Re-raise provider-specific codes with the sanitized message on either error API. */
export declare function workerFailure(failure: LlmFailure): LlmError;
