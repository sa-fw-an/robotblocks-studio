/** Where a note is: its staff (0 is the top staff) and its place in time on that staff. */
export type NotePlace = { staff: number; index: number };

const STAFF_STEP: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };
const TIME_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

function nearestIndex(places: readonly number[], x: number): number {
  let nearest = 0;
  places.forEach((place, index) => {
    if (Math.abs(place - x) < Math.abs((places[nearest] ?? place) - x)) nearest = index;
  });
  return nearest;
}

// Up and Down skip a staff with no notes, and land on the note nearest in time.
function staffAfter(
  staves: readonly number[][],
  from: NotePlace,
  step: number,
): NotePlace | undefined {
  const x = staves[from.staff]?.[from.index] ?? 0;
  for (let staff = from.staff + step; staff >= 0 && staff < staves.length; staff += step) {
    const places = staves[staff] ?? [];
    if (places.length > 0) return { staff, index: nearestIndex(places, x) };
  }
  return undefined;
}

/** The note an arrow key moves to: Left and Right go note to note in time, Up and Down between staves. Undefined at an edge or for another key. */
export function noteAfterKey(
  staves: readonly number[][],
  from: NotePlace,
  key: string,
): NotePlace | undefined {
  const staffStep = STAFF_STEP[key];
  if (staffStep !== undefined) return staffAfter(staves, from, staffStep);
  const timeStep = TIME_STEP[key];
  if (timeStep === undefined) return undefined;
  const index = from.index + timeStep;
  const count = staves[from.staff]?.length ?? 0;
  return index >= 0 && index < count ? { staff: from.staff, index } : undefined;
}
