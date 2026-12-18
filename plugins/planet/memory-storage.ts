import type { PlainValue } from '@rbs/plugin-api';
import { EMPTY_MEMORY, readMemory } from './planet-memory';
import type { PlanetMemory } from './planet-memory';

// Two copies of the app in different folders of one site keep their owner keys apart, like their projects.
function storageKey(): string {
  return `robotblocks-planet:${new URL('./', location.href).pathname}`;
}

// Broken text can't be mended: it reads as nothing kept, and the next change writes good text over it.
function parseKept(text: string): PlainValue | undefined {
  try {
    // JSON.parse gives back only plain values; readMemory checks each field.
    return JSON.parse(text) as PlainValue;
  } catch {
    return undefined;
  }
}

/** What Planet kept in this browser's local storage. */
export function loadMemory(): PlanetMemory {
  const text = localStorage.getItem(storageKey());
  return text === null ? EMPTY_MEMORY : readMemory(parseKept(text));
}

/** Keeps what Planet knows in this browser's local storage, so the toolbar and every view read the same. */
export function storeMemory(memory: PlanetMemory): void {
  localStorage.setItem(storageKey(), JSON.stringify(memory));
}
