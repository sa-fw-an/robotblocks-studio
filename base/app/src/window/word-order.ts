/** The items in A to Z order by the words each one shows, sorted the way the page's language sorts (09 §5). */
export function inWordOrder<Item>(items: readonly Item[], wordsOf: (item: Item) => string): Item[] {
  const collator = new Intl.Collator(document.documentElement.lang || undefined);
  return [...items].sort((first, second) => collator.compare(wordsOf(first), wordsOf(second)));
}

/** True when the words hold what was typed in a search box, big or small letters alike. */
export function hasSearch(words: string, search: string): boolean {
  return words.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
}
