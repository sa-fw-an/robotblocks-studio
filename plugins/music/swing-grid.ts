import {
  compareFractions,
  divideFractions,
  makeFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { countStartOf } from './bar-place';
import { QUARTERS_PER_WHOLE_NOTE, secondsFor } from './beat-time';
import type { Meter, MusicThreadMemory, PlannedNote, SwingGrid } from './memory';

const FULL_SWING = 100;
const HALF = 1 / 2;
// A full swing puts the middle of a beat where the last of three triplets is, as jazz does. Later than that sounds jerky.
const FULL_SWING_MIDDLE = 2 / 3;
const LONGEST_SWUNG_BEAT = makeFraction(1, QUARTERS_PER_WHOLE_NOTE);

// Eighths swing in 3/4 and 4/4. In 6/8 they come in threes, which already lilt, so there the sixteenths swing.
function swungBeat(beatValue: Fraction): Fraction {
  const isInThrees = beatValue.top % 3 === 0;
  let beat = isInThrees ? divideFractions(beatValue, makeFraction(3, 1)) : beatValue;
  while (compareFractions(beat, LONGEST_SWUNG_BEAT) > 0) {
    beat = divideFractions(beat, makeFraction(2, 1));
  }
  return beat;
}

/** The beats that swing for a thread's next note. Null inside a `swing` block, whose notes swing by its own amount only. */
export function swingGridOf(thread: MusicThreadMemory, meter: Meter): SwingGrid | null {
  if (thread.swing !== null) return null;
  return { from: countStartOf(thread).place, beat: swungBeat(meter.beatValue) };
}

// How finely a number of beats halves the beat: 1 for whole beats and triplets, 2 for halves, 4 for quarters.
function halvingOf({ bottom }: Fraction): number {
  let halving = 1;
  while ((bottom / halving) % 2 === 0) halving *= 2;
  return halving;
}

// Where a part of a beat, 0 to 1, moves: what comes before the middle is stretched, what comes after it squeezed.
function swungPart(part: number, middle: number): number {
  if (part <= HALF) return (part / HALF) * middle;
  return middle + ((part - HALF) / HALF) * (1 - middle);
}

// Only halves of a beat, and halves of those, move by the swing. A triplet stays even between the halves around it.
/** How many seconds later than written swing (0 to 100) puts this place, which is where the note starts or ends. */
export function swingDelay(note: PlannedNote, place: Fraction, swing: number): number {
  const grid = note.swingGrid;
  if (grid === null || swing === 0) return 0;
  const beats = divideFractions(subtractFractions(place, grid.from), grid.beat);
  // Added back once, as a place in the pickup is less than 0 and % keeps its sign.
  const part = (((beats.top % beats.bottom) + beats.bottom) % beats.bottom) / beats.bottom;
  const noteBeats = divideFractions(note.noteValue, grid.beat);
  const halving = Math.max(halvingOf(beats), halvingOf(noteBeats));
  const middle = HALF + (swing / FULL_SWING) * (FULL_SWING_MIDDLE - HALF);
  const cell = Math.floor(part * halving);
  const cellStart = swungPart(cell / halving, middle);
  const cellEnd = swungPart((cell + 1) / halving, middle);
  const swungTo = cellStart + (part * halving - cell) * (cellEnd - cellStart);
  return Math.max(swungTo - part, 0) * secondsFor(grid.beat, note.bpm);
}
