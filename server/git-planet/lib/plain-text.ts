const NOT_PLAIN = /[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu;

// JSON writes a letter that JavaScript keeps as two halves as two codes.
function toCodes(letter: string): string {
  return letter
    .split('')
    .map((half) => `\\u${half.charCodeAt(0).toString(16).padStart(4, '0')}`)
    .join('');
}

/** A value as one line of JSON for a terminal. Everything but letters, digits, signs and spaces is written as its
 * code, so a stranger's words can't move the cursor, turn the line around or hide a part of it. */
export function toPlainText(value: unknown): string {
  return JSON.stringify(value).replace(NOT_PLAIN, toCodes);
}
