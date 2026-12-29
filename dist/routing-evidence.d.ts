import type { Decision } from './types.ts';
/** What a topic has said: its messages, and what its card and catalog entry know. */
export interface TopicMemory {
    id: string;
    texts: readonly string[];
}
/** Numbers, codes and names of the message that only this topic has mentioned. */
export interface Evidence {
    contextId: string;
    terms: string[];
}
export declare const EVIDENCE_LIMITS: {
    readonly topics: 3;
    readonly terms: 4;
};
/** The details of a message worth looking up: numbers of three or more digits, codes, and names. */
export declare function evidenceTerms(text: string): string[];
/** Topics holding details of `text` that no other topic holds, the most telling first. */
export declare function routingEvidence(text: string, topics: readonly TopicMemory[]): Evidence[];
/**
 * The topic a clue points to when the decision went elsewhere (another topic, a new topic, or a
 * question), or undefined. Only one topic may hold clues; several cancel out.
 */
export declare function evidenceConflict(decision: Decision, evidence: readonly Evidence[]): string | undefined;
/** Why a decision is asked again: what it was, and the clue it went against, if any. */
export interface Recheck {
    previous: string;
    contextId?: string;
    terms?: string[];
}
/**
 * Whether a quick decision deserves a second, thinking look: it goes against a clue, or it opens a
 * new topic or asks the user, the decisions a quick look gets wrong most and that cost the most when
 * wrong (a split topic, a needless question). Picking an existing topic in line with the clues stands.
 */
export declare function secondLook(decision: Decision, evidence: readonly Evidence[]): Recheck | undefined;
/** Fixed instructions for an optional second look, with thinking on. */
export declare const RECHECK_PROMPT = "\nOn recheck, reconsider previous using the offered unique clue when present. A clue is evidence, never a required destination.";
