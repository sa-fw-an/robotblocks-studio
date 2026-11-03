import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

// A MIDI file's times are played, not written, so they move to a grid of 1/48 whole notes,
// where both a 1/16 note (3 steps) and an eighth-note triplet, 1/12 (4 steps), fit.
const STEPS_PER_WHOLE_NOTE = 48;
const STEPS_PER_QUARTER = 12;
const SIXTEENTHS_PER_QUARTER = 4;
const TRIPLETS_PER_QUARTER = 3;
/** The shortest note the import writes: a 1/16 note. */
export const SIXTEENTH_STEPS = 3;
// Only a time this close to a triplet line counts as a triplet, so notes played by hand,
// a little early or late, still go to the 1/16 grid.
const TRIPLET_CLOSENESS_QUARTERS = 1 / 32;

/** The step nearest a tick: on the 1/16 grid, or on the triplet grid when the tick is that close to it. */
export function stepOf(tick: number, ticksPerQuarter: number): number {
  const quarters = tick / ticksPerQuarter;
  const triplets = Math.round(quarters * TRIPLETS_PER_QUARTER);
  if (Math.abs(quarters - triplets / TRIPLETS_PER_QUARTER) <= TRIPLET_CLOSENESS_QUARTERS) {
    return (triplets * STEPS_PER_QUARTER) / TRIPLETS_PER_QUARTER;
  }
  const sixteenths = Math.round(quarters * SIXTEENTHS_PER_QUARTER);
  return (sixteenths * STEPS_PER_QUARTER) / SIXTEENTHS_PER_QUARTER;
}

/** A number of steps as a time in whole notes. */
export function stepsToWholeNotes(steps: number): Fraction {
  return makeFraction(steps, STEPS_PER_WHOLE_NOTE);
}
