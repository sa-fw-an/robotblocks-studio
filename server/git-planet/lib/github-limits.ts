import { randomUUID } from 'node:crypto';

// Past one of these, GitHub refuses the whole call.
const MOST_NAME_CHARS = 100;
const MOST_DESCRIPTION_CHARS = 350;
const MOST_TOPICS = 20;
const NAME_ENDING_CHARS = '-'.length + randomUUID().length;
/** How many items GitHub is asked for at a time: the most it gives. */
export const PAGE_SIZE = 100;
// The newest 500 of a list are enough, as many as the local stand-in gives.
const MOST_PAGES = 5;

/** A repo name GitHub takes. A long one ends in its random part, which must stay, so the middle goes. */
export function fitName(name: string): string {
  if (name.length <= MOST_NAME_CHARS) return name;
  return name.slice(0, MOST_NAME_CHARS - NAME_ENDING_CHARS) + name.slice(-NAME_ENDING_CHARS);
}

/** A repo description GitHub takes: one line, cut when it is long. */
export function fitDescription(description: string): string {
  const line = description.replace(/\p{Cc}+/gu, ' ');
  // As whole characters, so no emoji is cut in half.
  return Array.from(line).slice(0, MOST_DESCRIPTION_CHARS).join('');
}

/** As many of a repo's topics as GitHub takes. */
export function fitTopics(names: string[]): string[] {
  return names.slice(0, MOST_TOPICS);
}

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
