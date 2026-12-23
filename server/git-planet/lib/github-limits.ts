/** How many items GitHub is asked for at a time: the most it gives. */
export const PAGE_SIZE = 100;
// The newest 500 of a list are enough, as many as the local stand-in gives.
const MOST_PAGES = 5;

/** Reads a list GitHub gives in pages, one page after the other, up to 500 items. */
export async function readPages<Item>(
  readPage: (page: number) => Promise<Item[]>,
): Promise<Item[]> {
  const items: Item[] = [];
  for (let page = 1; page <= MOST_PAGES; page += 1) {
    const next = await readPage(page);
    items.push(...next);
    if (next.length < PAGE_SIZE) break;
  }
  return items;
}
