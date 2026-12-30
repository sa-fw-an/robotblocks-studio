import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

// A MIDI file's times are played, not written, so they move to a grid of 1/192 whole notes, where
// a 1/16 note (12 steps), a 1/64 note (3) and a triplet of 1/16 notes (8 each) all fit.
const STEPS_PER_WHOLE_NOTE = 192;
const STEPS_PER_QUARTER = 48;
/** A 1/16 note, the shortest length the wide grid has. */
export const SIXTEENTH_STEPS = 12;
/** A 1/64 note, the shortest length the fine grid has. */
export const SIXTY_FOURTH_STEPS = 3;
const EIGHTH_TRIPLET_STEPS = 16;
// The lines of the fine grid: 1/64 notes, and triplets of 1/16 notes.
const FINE_LINE_STEPS = [SIXTY_FOURTH_STEPS, 8];
// Only a time this close to a triplet line counts as a triplet, so notes played by hand,
// a little early or late, still go to the 1/16 grid.
const TRIPLET_CLOSENESS_STEPS = 1.5;
// A file written by a program is a tick or so off a fine line at most. Hands are not that exact.
export const FINE_CLOSENESS_STEPS = 0.5;
// Times played by hand land near a fine line about 4 times in 10, so 9 in 10 means a written rhythm.
const WRITTEN_SHARE = 0.9;

/** A tick in steps, not yet moved to any line. */
export function exactSteps(tick: number, ticksPerQuarter: number): number {
  return (tick / ticksPerQuarter) * STEPS_PER_QUARTER;
}

function nearestLine(steps: number, lineSteps: number): number {
  return Math.round(steps / lineSteps) * lineSteps;
}

/** The step nearest a tick on the wide grid: a 1/16 line, or an eighth-note triplet line when the tick is close to one. */
export function wideStepOf(tick: number, ticksPerQuarter: number): number {
  const steps = exactSteps(tick, ticksPerQuarter);
  const triplet = nearestLine(steps, EIGHTH_TRIPLET_STEPS);
  if (Math.abs(steps - triplet) <= TRIPLET_CLOSENESS_STEPS) return triplet;
  return nearestLine(steps, SIXTEENTH_STEPS);
}

/** The step of the fine grid's line a tick is on, or undefined when it is on none. */
export function fineStepOf(tick: number, ticksPerQuarter: number): number | undefined {
  const steps = exactSteps(tick, ticksPerQuarter);
  return FINE_LINE_STEPS.map((lineSteps) => nearestLine(steps, lineSteps)).find(
    (line) => Math.abs(steps - line) <= FINE_CLOSENESS_STEPS,
  );
}

/** Whether nearly all of these ticks are on the fine grid, so its short notes are written, not a hand's early or late ones. */
export function isWrittenRhythm(ticks: readonly number[], ticksPerQuarter: number): boolean {
  const onLine = ticks.filter((tick) => fineStepOf(tick, ticksPerQuarter) !== undefined);
  return onLine.length >= ticks.length * WRITTEN_SHARE;
}

/** A number of steps as a time in whole notes. */
export function stepsToWholeNotes(steps: number): Fraction {
  return makeFraction(steps, STEPS_PER_WHOLE_NOTE);
}
