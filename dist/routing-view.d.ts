import type { RoutingInput } from './llm-router.ts';
import type { ContextDescriptor } from './types.ts';
export declare const SUBJECT_LIMIT = 36;
/** Public routing labels are intentionally lossy. Never send a path, address, number, code,
 * pasted message, or the raw fallback title (it can be a copy of the whole first request). */
export declare function routingLabel(text: string, limit?: number): string;
export declare function copiesRequest(title: string, text: string): boolean;
/** There is no routing decision on an empty catalog. Derive a small local label,
 * skipping generic openings and sensitive values instead of copying the whole request. */
export declare function firstTopicLabel(text: string): string;
/**
 * A named return is an explicit selection, not an example of the last correction.
 * Require a delimited subject in a single topic heading. Do not infer a destination
 * from old answers, file contents, partial ASCII names or a second instruction.
 */
export declare function namedReturn(text: string, contexts: readonly ContextDescriptor[]): string | undefined;
export declare function routingView(input: RoutingInput): RoutingInput;
