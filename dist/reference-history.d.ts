import type { SessionEvent } from '@deepseek-ai/dsh-session';
export interface ReferenceStamp {
    related: string[];
    inputId?: string;
    sourceIds?: string[];
    facts?: {
        id: string;
        version: number;
    }[];
}
export declare function expiredResult(event: SessionEvent): boolean;
/** Read the canonical log without changing it. This projection is used for the next worker
 * request, search, and background extraction, including after a restart or a compaction. */
export declare function referenceHistory(events: readonly SessionEvent[], allowed: (topic: string) => boolean, invalid?: (source: ReferenceStamp) => boolean, reader?: string): {
    hidden: Set<number>;
    revoked: boolean;
    visible: Map<number, {
        text: string;
        stamp: ReferenceStamp;
    }>;
    needsRestart: boolean;
};
