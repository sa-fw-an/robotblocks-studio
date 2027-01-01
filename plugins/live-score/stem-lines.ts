import { HEAD_RADIUS_X } from './chord-places';
import { STEP_PIXELS, stepY } from './staff-layout';
import type { StaffRange } from './staff-layout';
import { timeX } from './timeline';
import type { Timeline } from './timeline';
import type { PlannedNote } from './written-notes';

// A stem is an octave long, from the note nearest its tip (Gould, "Behind Bars").
const STEM_STEPS = 7;
// A beam slants at most this much from its first stem to its last, so it never looks steep.
const MOST_BEAM_SLANT = 4;
// A quarter note has no flag or beam; each halving after it adds one.
const QUARTER_BOTTOM = 4;

/** A stem: its x, where it starts at the far head, and its tip. */
export type StemLine = { x: number; fromY: number; tipY: number };

/** How many flags or beams a note's value has: one for an eighth, two for a sixteenth. */
export function beamCount(note: PlannedNote): number {
  return Math.max(0, Math.round(Math.log2(note.written.value.bottom / QUARTER_BOTTOM)));
}

/** True for a note that has a stem: any note with sounds shorter than a whole note. */
export function hasStem(note: PlannedNote): boolean {
  return note.sounds.length > 0 && note.written.value.bottom > 1;
}

/** A note's stem on its own, an octave long, before any beam moves its tip. */
export function plainStem(
  note: PlannedNote,
  isUp: boolean,
  range: StaffRange,
  timeline: Timeline,
): StemLine {
  const steps = note.sounds.map(({ step }) => step);
  const direction = isUp ? 1 : -1;
  const far = isUp ? Math.min(...steps) : Math.max(...steps);
  const near = isUp ? Math.max(...steps) : Math.min(...steps);
  return {
    x: timeX(timeline, note.at) + direction * HEAD_RADIUS_X,
    fromY: stepY(range, far),
    // Counted in pixels from the near head, so a stem never stretches over a grand staff's gap.
    tipY: stepY(range, near) - direction * STEM_STEPS * STEP_PIXELS,
  };
}

// The beam follows the tune a little, then moves away from the heads until no stem is too short.
/** The stems of a beamed group, each reaching the one beam across their tips. */
export function beamedStems(
  group: readonly PlannedNote[],
  isUp: boolean,
  range: StaffRange,
  timeline: Timeline,
): StemLine[] {
  const stems = group.map((note) => plainStem(note, isUp, range, timeline));
  const first = stems[0];
  const last = stems.at(-1);
  if (first === undefined || last === undefined || first === last) return stems;
  const slant = Math.max(-MOST_BEAM_SLANT, Math.min(MOST_BEAM_SLANT, last.tipY - first.tipY));
  const beamY = (x: number) => first.tipY + (slant * (x - first.x)) / (last.x - first.x);
  const gaps = stems.map((stem) => beamY(stem.x) - stem.tipY);
  const shift = isUp ? Math.max(0, ...gaps) : Math.min(0, ...gaps);
  return stems.map((stem) => ({ ...stem, tipY: beamY(stem.x) - shift }));
}
