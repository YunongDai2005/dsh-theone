import type { ContextDescriptor, Decision } from './types.ts';
/** A request for a concrete part of another conversation. Never a topic digest. */
export type Field = 'dates' | 'amount' | 'budget' | 'color' | 'identifier' | 'format' | 'passage' | 'url';
export interface SourceLine {
    topicId: string;
    messageId: string;
    role: 'user' | 'assistant';
    text: string;
}
export interface TurnReference {
    topicId: string;
    messageId: string;
    field: Field;
    value: string;
}
export declare function backwardPointer(text: string): boolean;
export declare function requestsReference(text: string): boolean;
export declare function requestedFields(text: string): Field[];
export declare function requestsFact(text: string, label: string): boolean;
/**
 * A new artifact can require a field from the foreground without belonging to it.
 * Only override a selection of the source itself. Named destinations, updates to an
 * existing draft and direct follow-ups retain the router's choice.
 */
export declare function separateDeliverable(text: string, decision: Decision, topics: ContextDescriptor[], foreground?: string): Decision;
/** Newest first. User statements outrank an assistant's guess or suggestion. */
export declare function selectReference(lines: SourceLine[], field: Field): TurnReference | undefined;
/** Resolve "that" against the actual foreground BEFORE filtering. If the thing the user
 * pointed at is blocked, never silently choose a different, older, readable source. */
export declare function referenceTopics(text: string, decision: Decision, lines: SourceLine[], topics: ContextDescriptor[], allowed: (topicId: string) => boolean): string[];
export declare function resolveReferences(text: string, decision: Decision, lines: SourceLine[], topics: ContextDescriptor[], allowed: (topicId: string) => boolean): TurnReference[];
export declare function referenceText(refs: TurnReference[]): string;
