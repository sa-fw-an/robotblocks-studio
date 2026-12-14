import type { Project } from '@rbs/plugin-api';

/** A copy of the whole project, kept in this browser under a name, to go back to later. */
export type SavePoint = {
  id: string;
  name: string;
  // When it was made, as an ISO date and time.
  made: string;
  project: Project;
};

/** The bytes of a save point's pictures and sounds, by hash. Kept apart, once each, so the list never loads them. */
export type SavePointFiles = Record<string, Uint8Array>;

// Enough to go back a long way, small enough that one project can't fill the browser's storage.
export const MAX_SAVE_POINTS = 50;

/** The hashes of the files a save point's project uses. */
export function fileHashesOf(savePoint: SavePoint): string[] {
  return savePoint.project.assets.map((asset) => asset.hash);
}

/** The save points with the newest first. */
export function newestFirst(savePoints: readonly SavePoint[]): SavePoint[] {
  return savePoints.toSorted((first, second) => second.made.localeCompare(first.made));
}
