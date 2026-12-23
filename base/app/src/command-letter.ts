/** The letter of a key pressed with Ctrl or Cmd, in lower case, also with Caps Lock on. A keyboard for another
 * alphabet, like Arabic, types no Latin letter, so there it is the letter printed on that key on an English one. */
export function commandLetter({ key, code }: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const isOtherAlphabet = /^\p{L}+$/u.test(key) && !/\p{Script=Latin}/u.test(key);
  if (isOtherAlphabet && code.startsWith('Key')) return code.slice('Key'.length).toLowerCase();
  return key.toLowerCase();
}
