import { withoutAccents } from '../without-accents';

// How well some words match a search: a smaller rank shows first.
const EXACT = 0;
const EXACT_SEARCH_WORD = 1;
const STARTS = 2;
const WORD_STARTS = 3;
const CONTAINS = 4;
const SEARCH_WORD_STARTS = 5;

/** The rank of a match found only in a block's slot names: after every other match. */
export const SLOT_NAME = 6;

// The rank of a match on every typed word, each in a different place: after the others.
const EVERY_WORD = 7;

// Added to the rank of a match found only without accents: after every match on the words as typed.
const WITHOUT_ACCENTS = EVERY_WORD + 1;

/** Something a search found, with how well it matched. */
export type Ranked<Item> = { item: Item; rank: number };

/** How well a label matches the search words (already lower case): exact, starts with them,
 * has a word starting with them, or has them inside. Undefined when it doesn't match. */
export function rankLabel(label: string, words: string): number | undefined {
  const lower = label.toLowerCase();
  if (lower === words) return EXACT;
  if (lower.startsWith(words)) return STARTS;
  if (lower.split(' ').some((word) => word.startsWith(words))) return WORD_STARTS;
  if (lower.includes(words)) return CONTAINS;
  return undefined;
}

/** How well a full name like `logic.repeat` matches. It never comes before a label that starts with
 * the words, since every full name of a plugin starts the same. */
export function rankFullName(fullName: string, words: string): number | undefined {
  if (fullName === words) return EXACT;
  return fullName.includes(words) ? CONTAINS : undefined;
}

/** How well a block's search words, like "loop, again" for repeat, match: a whole one comes right
 * after an exact label, so "multiply" finds × first. The start of one comes after every label match. */
export function rankSearchWords(searchWords: string, words: string): number | undefined {
  const list = searchWords.toLowerCase().split(', ');
  if (list.includes(words)) return EXACT_SEARCH_WORD;
  return list.some((word) => word.startsWith(words)) ? SEARCH_WORD_STARTS : undefined;
}

/** How well several typed words match when each one starts a word somewhere in what a block shows or is known by,
 * like "turn right". One typed word has matched, or not, before this. */
export function rankEveryWord(known: readonly string[], words: string): number | undefined {
  const typed = words.split(/\s+/);
  if (typed.length < 2) return undefined;
  const knownWords = known.flatMap((text) => text.toLowerCase().split(/[\s,./]+/));
  const isKnown = typed.every((word) => knownWords.some((other) => other.startsWith(word)));
  return isKnown ? EVERY_WORD : undefined;
}

/** The rank `rankWith` gives the words as they are or, when nothing matches, without their accents. */
export function rankAccentsLast(
  rankWith: (read: (text: string) => string) => number | undefined,
): number | undefined {
  const rank = rankWith((text) => text);
  if (rank !== undefined) return rank;
  const plainRank = rankWith(withoutAccents);
  return plainRank === undefined ? undefined : WITHOUT_ACCENTS + plainRank;
}

/** The best of some ranks, or undefined when none matched. */
export function bestRank(ranks: readonly (number | undefined)[]): number | undefined {
  const found = ranks.filter((rank) => rank !== undefined);
  return found.length === 0 ? undefined : Math.min(...found);
}

/** The items, best match first. Items that match equally keep their order. */
export function byRank<Item>(found: readonly Ranked<Item>[]): Item[] {
  return found.toSorted((first, second) => first.rank - second.rank).map(({ item }) => item);
}
