import type { ContextStore } from './store.ts';
import { type TurnReference } from './turn-reference.ts';
/** How far topics share context: not at all, within an automatic topic workspace, or by learned relatedness. */
export type LinkScope = 'off' | 'workspace' | 'auto';
export type LinkReason = 'manual' | 'workspace' | 'project' | 'entities' | 'learned' | 'request';
export interface RelatedTopic {
    id: string;
    title: string;
    score: number;
    reasons: LinkReason[];
}
/**
 * Learning signals, in units of relatedness. A pair counts as related from 0.6. Switching between
 * topics and briefed news the Worker did not look up are not signals: alternating between unrelated
 * work is ordinary, and a Worker uses briefed news without looking anything up.
 */
export declare const LINK_SIGNAL: {
    readonly mention: 0.5;
    readonly lookup: 0.4;
};
/**
 * Topics related to `contextId` under `scope`, strongest first. Private topics never share, and a
 * pair the user kept apart never relates. Relatedness starts from structure (same workspace, same
 * project directory, shared entities) and grows with use; the user's links always count.
 */
export declare function relatedTopics(store: ContextStore, contextId: string, scope: LinkScope, limit?: number, now?: number): RelatedTopic[];
/**
 * Whether `source` may share with `reader` right now, read from current settings every time: never
 * when linking is off, a private topic, or a pair the user kept apart; within the same workspace only
 * (unless linked by hand) in workspace scope. Undefined means allowed; otherwise the reason.
 */
export declare function mayShare(store: ContextStore, scope: LinkScope, source: string, reader: string): 'off' | 'unknown' | 'private' | 'workspace' | undefined;
/** The worker sees only material selected for this input. No routing candidates, standing
 * links, inferred groups, other topics' rules or unfiltered main-chat transcripts. */
export declare function buildBriefing(input: {
    references?: TurnReference[];
    facts?: string[];
}): {
    text: string;
} | undefined;
