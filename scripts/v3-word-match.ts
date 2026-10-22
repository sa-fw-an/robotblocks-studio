/** v3's translations for one language: the exact English texts, and the same texts with case and punctuation dropped. */
export type V3Words = { exact: Map<string, string>; loose: Map<string, string> };

// Our English that names the same block or term as a different v3 text, often only British against American spelling.
const V3_NAMES: Record<string, string> = {
  colour: 'color',
  Colour: 'color',
  'set colour': 'set color',
  neighbour: 'neighbor',
  'square root': 'sqrt',
  'round down': 'int',
  calc: 'calculate',
  set: 'store in',
  'wait until': 'wait for',
  'semitone transpose': 'semi-tone transpose',
  'set pan': 'set panning',
  'set instrument volume': 'set synth volume',
  'instrument volume': 'synth volume',
  'to letter': 'to ASCII',
  'bar count': 'measure count',
  scroll: 'scroll xy',
};

// v3 uses these words with another meaning: "on" starts an event block, "to" ends "set ... to", and "x1" became "x".
const SKIPPED_ENGLISH = new Set(['on', 'to', 'x1', 'x2', 'y1', 'y2']);
// The left and right sides of a sum are not the directions left and right, which is what v3's words mean.
const SKIPPED_KEY = /^logic\.[^.]+\.slots\.(left|right)$/;

const MARK = /\{\w+\}/;
const TRAILING_PUNCTUATION = /\p{P}+$/u;
const TRAILING_SYMBOLS = /\s*\p{S}+$/u;
// A translation that starts like this is a slip in v3's file, like ", repeat".
const BROKEN_START = /^[,;:.]/;
// Far more words than ours means v3 put a help sentence where its label should be, so it means something else.
const MOST_WORDS_PER_WORD = 3;

function countWords(text: string): number {
  return text.split(/\s+/).length;
}

function looseForm(text: string): string {
  return text
    .toLowerCase()
    .replaceAll(/[\p{P}\s]+/gu, ' ')
    .trim();
}

/** Puts v3's translations in the two lookups. */
export function makeV3Words(translations: Map<string, string>): V3Words {
  const loose = new Map<string, string>();
  for (const english of translations.keys()) {
    if (!loose.has(looseForm(english))) loose.set(looseForm(english), english);
  }
  return { exact: translations, loose };
}

// v3's English text for ours, as found by the three match rules, in order.
function findV3English(english: string, v3Words: V3Words): string | undefined {
  if (v3Words.exact.has(english)) return english;
  const loose = v3Words.loose.get(looseForm(english));
  if (loose !== undefined) return loose;
  const v3Name = V3_NAMES[english];
  return v3Name !== undefined && v3Words.exact.has(v3Name) ? v3Name : undefined;
}

// Our English may end in a different full stop or "…" than v3's; ours wins.
function matchEnding(words: string, english: string, v3English: string): string {
  const ending = TRAILING_PUNCTUATION.exec(english)?.[0] ?? '';
  const v3Ending = TRAILING_PUNCTUATION.exec(v3English)?.[0] ?? '';
  if (ending === v3Ending) return words;
  return words.replace(TRAILING_PUNCTUATION, '') + ending;
}

// "Play" matched to v3's "play" starts with a capital letter, like ours.
function matchCapital(words: string, english: string, v3English: string, language: string): string {
  const isCapital = (text: string) =>
    text !== text.toLowerCase() && text[0] === text[0]?.toUpperCase();
  if (!isCapital(english) || isCapital(v3English)) return words;
  return (words[0] ?? '').toLocaleUpperCase(language) + words.slice(1);
}

function translateText(english: string, v3Words: V3Words, language: string): string | undefined {
  const v3English = findV3English(english, v3Words);
  const words = v3English === undefined ? undefined : v3Words.exact.get(v3English)?.trim();
  if (v3English === undefined || words === undefined || BROKEN_START.test(words)) return undefined;
  if (MARK.test(words) || words.includes('%')) return undefined;
  if (countWords(words) > MOST_WORDS_PER_WORD * countWords(english) + 1) return undefined;
  return matchCapital(matchEnding(words, english, v3English), english, v3English, language);
}

/** v3's human translation of one of our English texts, or nothing when v3 has none that means the same. */
export function translateFromV3(
  key: string,
  english: string,
  v3Words: V3Words,
  language: string,
): string | undefined {
  if (MARK.test(english) || SKIPPED_ENGLISH.has(english) || SKIPPED_KEY.test(key)) return undefined;
  // "sharp ♯": the words come from v3, and the sign stays as it is.
  const symbols = TRAILING_SYMBOLS.exec(english)?.[0] ?? '';
  const words = english.slice(0, english.length - symbols.length);
  if (words === '') return undefined;
  const translated = translateText(words, v3Words, language);
  return translated === undefined ? undefined : translated + symbols;
}
