// A tool view can't hear messages itself, so the plugin's one listener tells the open views here.
const listeners = new Set<() => void>();

/** Tells every open Phrase Maker that the project changed, undo and redo included. */
export function tellProjectChanged(): void {
  for (const listener of listeners) listener();
}

/** Calls the listener after each project change, until the returned function is called. */
export function listenToProjectChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
