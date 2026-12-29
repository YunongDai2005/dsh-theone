/** Invalid display metadata is ignored, never a reason to retry classification. */
export function normalizeTopicLabel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const label = value.normalize('NFKC').trim().replace(/ +/g, ' ')
  if (/^\p{Script=Han}{2,4}$/u.test(label)) return label
  // Bound long English words as well as the word count so the label fits a bubble.
  if ([...label].length <= 24 && /^\p{Script=Latin}+(?: \p{Script=Latin}+)?$/u.test(label)) return label
  return undefined
}

/** A generated duration can contradict the user's dates (and become part of the
 * worker's instructions). Keep durations only when the user supplied them. */
export function supportedDuration(title: string, request: string): string {
  const duration = /(?:[零〇一二两三四五六七八九十百]+|\d+)\s*(?:天|晚|夜|周)(?![空上间日末])|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:days?|nights?|weeks?)\b/gi
  const key = (phrase: string) => phrase.toLowerCase().replace(/[\s-]/g, '')
  const stated = new Set((request.match(duration) ?? []).map(key))
  return title.replace(duration, phrase => stated.has(key(phrase)) ? phrase : '').replace(/\s+/g, ' ').trim()
}
