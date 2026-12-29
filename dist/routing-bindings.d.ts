import { type LearningSource } from './learning-journal.ts';
/** Plugin input protocol, NOT additional fields invented on DSH's user source. */
export interface BindingInput {
    replyTo?: string;
    pendingResponse?: string;
    steeringOf?: string;
}
export interface BindingReference {
    id: string;
    sessionId: string;
    topicId: string;
    kind: 'reply' | 'question' | 'approval';
    source: 'foreground' | 'background' | 'inferred';
    sources: LearningSource[];
    request?: {
        callId?: string;
        questionIds?: string[];
    };
    temporary?: TemporaryReturn;
    /** An interrupted answer or a tool step is not a completed conversational turn. */
    incomplete?: boolean;
    /** A later manual selection supersedes inference, not explicit replyTo. */
    superseded?: boolean;
}
export interface SteeringOwner {
    inputId: string;
    topicId: string;
    sources: LearningSource[];
}
export interface BindingResolution {
    status: 'none' | 'applied' | 'rejected';
    kind?: 'reply' | 'question' | 'approval' | 'steering';
    topicId?: string;
    refs?: string[];
    sources?: LearningSource[];
    reason?: string;
}
export interface TemporaryReturn {
    returnTopicId?: string;
    sources: LearningSource[];
    kind?: 'model_aside' | 'arithmetic';
}
export type ContinuationIntent = 'resume' | 'acknowledge' | 'revision' | 'follow-up' | 'last-reply';
/** An inference from server observations, never an explicit reply or an approval grant. */
export interface ContinuationResolution {
    status: 'none' | 'applied' | 'conflict';
    kind?: 'pending' | 'foreground' | 'temporary-return';
    topicId?: string;
    refs?: string[];
    sources?: LearningSource[];
    temporary?: TemporaryReturn;
}
export interface RoutingAttention {
    foreground?: {
        messageId: string;
        topicId: string;
        returnTopicId?: string;
    };
    background: {
        messageId: string;
        topicId: string;
    }[];
    pending?: {
        id: string;
        topicId: string;
        kind: 'question' | 'approval';
    }[];
    pendingOverflow?: boolean;
    /** Receipt provenance only; buildPayload never sends these sources. */
    sources?: LearningSource[];
}
/** Server-owned provenance, separate from optional shadow observations. No text or grants.
 * Pending requests expire on runtime restart: an old UI answer must never revive a closed wait.
 * Registration is a trusted in-process producer seam; HTTP clients can only reference records.
 */
export declare class RoutingBindings {
    private gateway;
    private valid;
    private readonly db;
    private readonly runtime;
    constructor(path: string, gateway: string, valid: (sources: LearningSource[]) => boolean);
    close(): void;
    record(reference: BindingReference): void;
    closeReference(id: string): void;
    clearForeground(): void;
    rememberInput(session: string, message: string, input: BindingInput): void;
    input(session: string, message: string): BindingInput;
    resolve(input: BindingInput, topics: ReadonlySet<string>, steering?: SteeringOwner): BindingResolution;
    /** Bounded reads; validity always uses LearningJournal's existing stage cache. */
    /** A position belongs to a visible reply, never a tool step or a background
     * finish. Refuse to slide backwards across a manual selection or a missing head. */
    recentReplies(topics: ReadonlySet<string>, sessionId: string): BindingReference[];
    private observations;
    temporaryReturn(topics: ReadonlySet<string>, currentId?: string): TemporaryReturn;
    continuation(topics: ReadonlySet<string>, currentId: string | undefined, intent: ContinuationIntent, sessionId: string): ContinuationResolution;
    attention(topics: ReadonlySet<string>, sessionId?: string): RoutingAttention | undefined;
    references(topics: ReadonlySet<string>): BindingReference[];
}
export declare function parseBindingInput(value: unknown): BindingInput;
