import type { ListQuery } from './explore-calls';
import { fieldsOf } from './read-fields';

// Enough lists to go back through a few tags and orders offline, small enough for local storage.
const MOST_KEPT_LISTS = 12;

// Two copies of the app in different folders of one site keep their lists apart, like their projects.
function storageKey(): string {
  return `robotblocks-planet-browse:${new URL('./', location.href).pathname}`;
}

// The first page of a list is kept; later pages only add to it.
function nameOf(query: ListQuery): string {
  return JSON.stringify([query.text.trim(), query.maker, query.tag, query.order]);
}

function readKept(): Record<string, unknown> {
  const text = localStorage.getItem(storageKey());
  if (text === null) return {};
  try {
    // JSON.parse gives back plain values; each list is checked as it is read.
    return fieldsOf(JSON.parse(text) as unknown) ?? {};
  } catch {
    // Broken text reads as nothing kept, and the next list written replaces it.
    return {};
  }
}

/** Keeps the server's answer for the first page of a list, so Explore shows it again when Planet can't be reached. */
export function keepList(query: ListQuery, answer: unknown): void {
  const kept = Object.entries(readKept()).filter(([name]) => name !== nameOf(query));
  const newest = [[nameOf(query), answer], ...kept].slice(0, MOST_KEPT_LISTS);
  try {
    localStorage.setItem(storageKey(), JSON.stringify(Object.fromEntries(newest)));
  } catch {
    // The browser's storage is full. The kept list is only a spare for offline, so Explore goes on without it.
  }
}

/** The server's answer for the first page of a list as last seen here, unchecked, or undefined when none was kept. */
export function findKeptList(query: ListQuery): unknown {
  return readKept()[nameOf(query)];
}
