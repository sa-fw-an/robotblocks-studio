/** A staff's clef: treble, bass, both joined as a grand staff, or the one line of a percussion line. */
export type Clef = 'treble' | 'bass' | 'grand' | 'line';

/** The steps a staff shows, top and bottom, and the room in steps between a grand staff's two staves (0 for one staff). A step is a line or a space: C4 is step 28, D4 is 29. */
export type StaffRange = { top: number; bottom: number; gap: number };

/** Pixels from one step to the next: half the gap between two staff lines. */
export const STEP_PIXELS = 4;

/** Middle C's step. */
export const MIDDLE_C = 28;
// The steps of each clef's five lines, bottom to top: E4 to F5, and G2 to A3.
const TREBLE_LINES = [30, 32, 34, 36, 38];
const BASS_LINES = [18, 20, 22, 24, 26];
// A percussion line's one line is where a five-line staff's middle line is.
const ONE_LINE = [34];
/** The step of a treble staff's middle line, B4. */
export const TREBLE_MIDDLE = 34;
/** The step of a bass staff's middle line, D3. */
export const BASS_MIDDLE = 22;
// Room above and below the outermost line or note, for stems and accidentals.
const MARGIN_STEPS = 4;
// A grand staff's bass staff sits this many steps lower than the pitches alone would put it, so
// eight spaces part the two staves (two staff heights), with room for ledger lines round middle C.
const GRAND_STAFF_GAP_STEPS = 12;
// A pitch far past hearing would need millions of short lines and freeze the page.
const MOST_LEDGERS = 100;

/** Treble for notes from middle C up, bass for notes up to middle C, and a grand staff when they go below and above it. */
export function chooseClef(steps: readonly number[]): Clef {
  const isBelow = steps.some((step) => step < MIDDLE_C);
  const isAbove = steps.some((step) => step > MIDDLE_C);
  if (isBelow && isAbove) return 'grand';
  return isBelow ? 'bass' : 'treble';
}

/** The steps of a clef's lines. */
export function staffLines(clef: Clef): number[] {
  if (clef === 'treble') return TREBLE_LINES;
  if (clef === 'line') return ONE_LINE;
  if (clef === 'bass') return BASS_LINES;
  return [...BASS_LINES, ...TREBLE_LINES];
}

/** The short lines a note above or below the staff needs, by step. Middle C between a grand staff's two staves has one. */
export function ledgerSteps(step: number, clef: Clef): number[] {
  const lines = staffLines(clef);
  const highest = Math.max(...lines);
  const lowest = Math.min(...lines);
  const ledgers: number[] = [];
  for (let count = 1; count <= MOST_LEDGERS; count++) {
    if (highest + 2 * count <= step) ledgers.push(highest + 2 * count);
    if (lowest - 2 * count >= step) ledgers.push(lowest - 2 * count);
  }
  if (clef === 'grand' && step === MIDDLE_C) ledgers.push(MIDDLE_C);
  return ledgers;
}

/** The steps a staff shows: its lines and every note, with room for stems. */
export function staffRange(clef: Clef, steps: readonly number[]): StaffRange {
  const shown = [...staffLines(clef), ...steps];
  const top = Math.max(...shown) + MARGIN_STEPS;
  const gap = clef === 'grand' ? GRAND_STAFF_GAP_STEPS : 0;
  return { top, bottom: Math.min(...shown) - MARGIN_STEPS, gap };
}

/** How far down from the top of the staff a step is drawn, in pixels. On a grand staff, steps below middle C sit on the bass staff, below the gap. */
export function stepY(range: StaffRange, step: number): number {
  const gapAbove = step < MIDDLE_C ? range.gap : 0;
  return (range.top - step + gapAbove) * STEP_PIXELS;
}

/** The staff's height in pixels. */
export function staffHeight(range: StaffRange): number {
  return (range.top - range.bottom + range.gap) * STEP_PIXELS;
}

/** The step a stem turns at: notes below it point their stems up. */
export function middleStep(clef: Clef): number {
  if (clef === 'treble' || clef === 'line') return TREBLE_MIDDLE;
  if (clef === 'bass') return BASS_MIDDLE;
  return MIDDLE_C;
}
