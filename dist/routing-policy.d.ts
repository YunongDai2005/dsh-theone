import type { ContextDescriptor, Decision } from './types.ts';
/** Keep credentials out of classifier payloads and automatically generated titles. */
export declare function redactRoutingText(text: string): string;
/** Routing needs old conversation state only for an actual backward reference.
 * Missing factual knowledge (including an unfamiliar name) is the Worker's job.
 */
export declare function referencesHistory(text: string): boolean;
/**
 * TheOne does not ask the user where a message belongs. An unclear decision settles on the topic the
 * classifier leaned to (the current one when it is among the candidates), keeping the other candidates
 * only for correction; with no candidate it stays in the current topic, or starts a new one. Only a
 * missing model and an unclear "wrong topic" (a correction the user started) still ask.
 */
export declare function settleUnclear(decision: Decision, text: string, contexts: readonly ContextDescriptor[], currentId?: string): Decision;
export declare function uniqueTopicTitle(text: string, contexts: ContextDescriptor[]): string;
export declare function localTopicName(text: string, contexts: ContextDescriptor[]): {
    title: string;
    localTitle: true;
};
export declare function newIndependentTopic(text: string, contexts: ContextDescriptor[], reason: string): Decision;
/** A short utterance tells us what the user is doing, not necessarily to which topic. */
export declare function shortTurnIntent(text: string): 'resume' | 'acknowledge' | 'revision' | 'follow-up' | undefined;
/** The caller has already checked pending and foreground state. */
export declare function continuesCurrent(text: string): boolean;
/**
 * "Wrong topic" said right after a reply: the previous message belonged elsewhere. Returns what
 * follows the phrase (often the right topic, e.g. "分错了，是论文的"), or undefined.
 */
export declare function spokenCorrection(text: string): string | undefined;
/** The noun after a demonstrative and its measure word, or a relative clause. */
export declare function pointedSubject(question: string): string | undefined;
export declare function directCorrection(text: string, previous: {
    id: string;
    text: string;
    contextId: string;
}, contexts: ContextDescriptor[]): Decision | undefined;
/** Search terms in the order they appear: dense-script runs of 2–8 characters, and words starting with a letter. */
export declare const SEARCH_TERM: RegExp;
/** A few distinctive terms of a message, used to teach a topic what belongs to it. */
export declare function topicTerms(text: string, limit?: number): string[];
/** Word and character-pair features of a short message, for cheap similarity without a model call. */
export declare function textFeatures(text: string): Set<string>;
/** Overlap of two feature sets, 0 (nothing shared) to 1 (identical). */
export declare function similarity(a: Set<string>, b: Set<string>): number;
export declare const MERGE_SHARED_NAMES = 2;
export declare const MERGE_TITLE_SIMILARITY = 0.6;
export declare const MERGE_NAME_MIN_LENGTH = 2;
export declare const MERGE_ENGLISH_NAME_MIN_LETTERS = 3;
export interface MergeTopic {
    title: string;
    summary?: string;
    names?: readonly string[];
    entities?: readonly string[];
    cwd?: string;
}
/** The original rule remains the fallback when no classifier is configured. */
export declare function mergeSimilarity(a: MergeTopic, b: MergeTopic): {
    sharedNames: number;
    titleSimilarity: number;
} | undefined;
/** Recall-oriented candidates only: a model must approve these before the user sees them. */
export declare function mergeCandidateSimilarity(a: MergeTopic, b: MergeTopic): {
    sharedNames: number;
    titleSimilarity: number;
} | undefined;
