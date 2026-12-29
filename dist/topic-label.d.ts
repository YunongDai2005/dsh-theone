/** Invalid display metadata is ignored, never a reason to retry classification. */
export declare function normalizeTopicLabel(value: unknown): string | undefined;
/** A generated duration can contradict the user's dates (and become part of the
 * worker's instructions). Keep durations only when the user supplied them. */
export declare function supportedDuration(title: string, request: string): string;
