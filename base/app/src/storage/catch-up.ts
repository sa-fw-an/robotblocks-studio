import { openText } from './open-text';
import type { Running } from './open-text';
import * as store from './project-store';

// Renaming keeps the time of the last change, and an opened file brings its own, so any difference is newer work.
function isDifferent(stored: store.ProjectSummary, open: { title: string; modified: string }) {
  return stored.modified !== open.modified || stored.title !== open.title;
}

/** Opens the project again when another tab has saved other work into it. A change made here that still waits to be
 * saved is never thrown away, and a project shared with other people gets its changes from them. */
export async function catchUp(running: Running): Promise<void> {
  const { autosave, database, program } = running;
  const open = program.read();
  const storedText = await store.readProjectText(database, open.id);
  const isBusyHere = autosave.hasWaitingChange() || program.isShared();
  if (storedText === undefined || isBusyHere || program.read() !== open) return;
  const stored = store.summaryOf(storedText);
  if (stored !== undefined && isDifferent(stored, open)) await openText(running, storedText);
}

/** Shows the newest work whenever the user comes back to this tab, so an edit here never overwrites another tab's. */
export function catchUpOnReturn(running: Running): void {
  window.addEventListener('focus', () => void catchUp(running));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void catchUp(running);
  });
}
