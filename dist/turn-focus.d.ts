import type { ContinuationIntent } from './routing-bindings.ts';
import type { ContextDescriptor } from './types.ts';
export declare function mentionsLastReply(text: string): boolean;
export declare function continuationIntent(text: string): ContinuationIntent | undefined;
export declare function competingSubject(text: string, foreground: string, contexts: readonly ContextDescriptor[], exchange: string): boolean;
