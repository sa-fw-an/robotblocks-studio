import type { Project } from '@rbs/plugin-api';

/** A copy of the whole project, kept in this browser under a name, to go back to later. */
export type SavePoint = {
  id: string;
  name: string;
  // When it was made, as an ISO date and time.
  made: string;
  project: Project;
  // The bytes of the project's pictures and sounds, by hash, so a file deleted since can come back.
  files: Record<string, Uint8Array>;
};

// Enough to go back a long way, small enough that one project can't fill the browser's storage.
export const MAX_SAVE_POINTS = 50;

/** The list with a new save point first. Past the limit, the oldest ones are dropped. */
export function withNewSavePoint(savePoints: readonly SavePoint[], added: SavePoint): SavePoint[] {
  return [added, ...savePoints].slice(0, MAX_SAVE_POINTS);
}

/** The list with one save point given a new name. */
export function withNewName(
  savePoints: readonly SavePoint[],
  id: string,
  name: string,
): SavePoint[] {
  return savePoints.map((savePoint) => (savePoint.id === id ? { ...savePoint, name } : savePoint));
}

/** The list without one save point. */
export function withoutSavePoint(savePoints: readonly SavePoint[], id: string): SavePoint[] {
  return savePoints.filter((savePoint) => savePoint.id !== id);
}
