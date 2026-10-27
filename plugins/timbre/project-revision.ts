import { useSyncExternalStore } from 'react';

// A tool view has no way to hear project changes itself, so the plugin's one listener tells it here.
let revision = 0;
const listeners = new Set<() => void>();

/** Counts one more change to the project, so open tool views read it again. */
export function noteProjectChanged(): void {
  revision += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Draws the calling view again after every project change, undo included. */
export function useProjectRevision(): number {
  return useSyncExternalStore(subscribe, () => revision);
}
