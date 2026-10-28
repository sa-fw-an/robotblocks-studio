import { useSyncExternalStore } from 'react';

// The plugin hears each project change once and counts it, so an open tool shows an undo straight away.
let changeCount = 0;
const views = new Set<() => void>();

/** Counts a project change and draws the open tool again. */
export function countProjectChange(): void {
  changeCount += 1;
  views.forEach((draw) => {
    draw();
  });
}

/** Draws the calling view again after each project change, undo and redo included. */
export function useProjectChanges(): number {
  return useSyncExternalStore(
    (draw) => {
      views.add(draw);
      return () => views.delete(draw);
    },
    () => changeCount,
  );
}
