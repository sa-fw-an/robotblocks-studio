// Letters Unicode doesn't take apart into a plain letter and a mark, as people type them without their own keyboard.
const PLAIN_LETTERS: Record<string, string> = { ß: 'ss', ı: 'i', ə: 'e', œ: 'oe' };

/** Text in small letters with its Latin letters plain, so `atrás` becomes `atras`. Marks in other scripts, like Hindi
 * vowel signs, change the word, so they stay. */
export function withoutAccents(text: string): string {
  return text
    .toLowerCase()
    .replace(/\p{Script=Latin}\p{M}*/gu, (letter) => letter.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[ßıəœ]/g, (letter) => PLAIN_LETTERS[letter] ?? letter);
}
