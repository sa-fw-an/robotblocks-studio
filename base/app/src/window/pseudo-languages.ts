import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject } from '@rbs/plugin-api';
import type { LanguageFiles } from '../find-text';

const REVERSED = 'en-x-reversed';
const RIGHT_TO_LEFT = 'en-x-rtl';

/** The codes of the test languages. They are made from English, so layout can be checked without a translator (12 §8). */
export const PSEUDO_LANGUAGE_CODES: readonly string[] = [REVERSED, RIGHT_TO_LEFT];

// Every text file holds only words and groups of words.
function reverseWordOrder(words: PlainObject): PlainObject {
  const reversed: PlainObject = {};
  for (const [key, value] of Object.entries(words)) {
    if (typeof value === 'string') reversed[key] = value.split(' ').reverse().join(' ');
    if (isPlainObject(value)) reversed[key] = reverseWordOrder(value);
  }
  return reversed;
}

function reverseEveryFile(english: LanguageFiles): LanguageFiles {
  return Object.fromEntries(
    Object.entries(english).map(([topic, words]) => [topic, reverseWordOrder(words)]),
  );
}

/** A test language: the English words in reversed order, or the English words laid out right to left (09 §9.4, §9.5). */
export function makePseudoLanguage(code: string, english: LanguageFiles): LanguageFiles {
  const window = english.window ?? {};
  if (code === REVERSED) {
    const reversed = reverseEveryFile(english);
    const name = window.pseudoReversedName ?? REVERSED;
    return { ...reversed, window: { ...reversed.window, languageName: name } };
  }
  const name = window.pseudoRightToLeftName ?? RIGHT_TO_LEFT;
  return { ...english, window: { ...window, languageName: name, direction: 'rtl' } };
}
