/** A named moment of a project, kept in this browser to go back to later. Its save file is kept apart, so the list never loads it. */
export type SavePoint = {
  id: string;
  projectId: string;
  name: string;
  // When it was made, as an ISO date and time.
  made: string;
  blockCount: number;
};

// Enough to go back a long way, small enough that one project can't fill the browser's storage.
export const MAX_SAVE_POINTS = 50;

/** The save points with the newest first. */
export function newestFirst(savePoints: readonly SavePoint[]): SavePoint[] {
  return savePoints.toSorted((first, second) => second.made.localeCompare(first.made));
}
