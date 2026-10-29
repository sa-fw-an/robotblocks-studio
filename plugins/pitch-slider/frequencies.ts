import type { FoundBlock } from '../tools/services';

/** The frequencies one slider can reach: an octave below its starting frequency to an octave above (v3 MakeToolbar). */
export type SliderRange = { lowest: number; highest: number };

// v3's pitch slider block holds hertz 392 when nothing else is inside.
const DEFAULT_HZ = 392;
const OCTAVE = 2;
// The arrow keys move by a semitone of equal temperament, 12 to the octave; Shift moves a whole octave (v3 keyHandler).
const STEPS_PER_OCTAVE = 12;
const SEMITONE = OCTAVE ** (1 / STEPS_PER_OCTAVE);

/** A frequency for each hertz block in the tool block's mouth, in their order; 392 when there are none. */
export function readSetupFrequencies(setup: readonly FoundBlock[]): number[] {
  const frequencies = setup.flatMap(({ block }) => {
    const hz = block.slots?.hz;
    return block.name === 'music.hertz' && typeof hz === 'number' && hz > 0 ? [hz] : [];
  });
  return frequencies.length > 0 ? frequencies : [DEFAULT_HZ];
}

export function rangeOf(startingHz: number): SliderRange {
  return { lowest: startingHz / OCTAVE, highest: startingHz * OCTAVE };
}

/** The frequency `steps` semitones from the nearest semitone above the range's lowest, kept inside the range (v3 _stepFrequency). */
export function stepFrequency(hz: number, steps: number, range: SliderRange): number {
  const nearestStep = Math.round(Math.log(hz / range.lowest) / Math.log(SEMITONE));
  const stepped = range.lowest * SEMITONE ** (nearestStep + steps);
  return Math.min(range.highest, Math.max(range.lowest, stepped));
}

/** How many semitones an arrow key moves: one, or an octave with Shift. */
export function stepsForKey(isShift: boolean): number {
  return isShift ? STEPS_PER_OCTAVE : 1;
}
