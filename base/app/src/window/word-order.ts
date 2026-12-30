/** The items in A to Z order by the words each one shows, sorted the way the page's language sorts. */
export function inWordOrder<Item>(items: readonly Item[], wordsOf: (item: Item) => string): Item[] {
  const collator = new Intl.Collator(document.documentElement.lang || undefined);
  return [...items].sort((first, second) => collator.compare(wordsOf(first), wordsOf(second)));
}

/** True when the words hold every word typed in a search box, in any order, big or small letters alike. */
export function hasSearch(words: string, search: string): boolean {
  const known = words.toLocaleLowerCase();
  const typed = search.trim().toLocaleLowerCase().split(/\s+/);
  return typed.every((word) => known.includes(word));
}
