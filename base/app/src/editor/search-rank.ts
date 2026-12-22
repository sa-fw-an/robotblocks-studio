// How well some words match a search: a smaller rank shows first.
const EXACT = 0;
const EXACT_SEARCH_WORD = 1;
const STARTS = 2;
const WORD_STARTS = 3;
const CONTAINS = 4;
const SEARCH_WORD_STARTS = 5;

/** The rank of a match found only in a block's slot names: after every other match. */
export const SLOT_NAME = 6;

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

/** The best of some ranks, or undefined when none matched. */
export function bestRank(ranks: readonly (number | undefined)[]): number | undefined {
  const found = ranks.filter((rank) => rank !== undefined);
  return found.length === 0 ? undefined : Math.min(...found);
}

/** The items, best match first. Items that match equally keep their order. */
export function byRank<Item>(found: readonly Ranked<Item>[]): Item[] {
  return found.toSorted((first, second) => first.rank - second.rank).map(({ item }) => item);
}
