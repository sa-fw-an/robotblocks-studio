import {
  BASS_MIDDLE,
  middleStep,
  staffLines,
  STEP_PIXELS,
  stepY,
  TREBLE_MIDDLE,
} from './staff-layout';
import type { Clef, StaffRange } from './staff-layout';

/** A clef drawn on a staff: which one, and the y of the line it names (G4 for treble, F3 for bass). */
export type ClefPlace = { shape: 'treble' | 'bass'; y: number };

// The treble clef curls round G4, the second line up; the bass clef's dots sit either side of F3, the second line down.
const G_LINE = 32;
const F_LINE = 24;
// A time signature's number fills two spaces, four steps, from the line its foot stands on.
const TIME_NUMBER_STEPS = 4;
// How tall a digit is for its font size, in most fonts: digits are as tall as capital letters.
const DIGIT_HEIGHT_PER_FONT_SIZE = 0.72;

/** The font size that makes a time signature's digits two spaces tall. */
export const TIME_NUMBER_FONT_SIZE = (TIME_NUMBER_STEPS * STEP_PIXELS) / DIGIT_HEIGHT_PER_FONT_SIZE;

/** The clefs a pitch staff starts with: one, or both on a grand staff. */
export function clefPlaces(clef: Clef, range: StaffRange): ClefPlace[] {
  const treble: ClefPlace = { shape: 'treble', y: stepY(range, G_LINE) };
  const bass: ClefPlace = { shape: 'bass', y: stepY(range, F_LINE) };
  if (clef === 'grand') return [treble, bass];
  return clef === 'bass' ? [bass] : [treble];
}

/** Moves and sizes an outline measured in steps so it sits at this point of the staff. */
export function outlineTransform(x: number, y: number): string {
  return `translate(${String(x)} ${String(y)}) scale(${String(STEP_PIXELS)})`;
}

/** Where a time signature's numbers stand, by the y of each one's foot: the top number on the middle line, the bottom one on the bottom line, on each staff. */
export function timeNumberFeet(clef: Clef, range: StaffRange): { top: number; bottom: number }[] {
  const middles = clef === 'grand' ? [TREBLE_MIDDLE, BASS_MIDDLE] : [middleStep(clef)];
  return middles.map((middle) => ({
    top: stepY(range, middle),
    bottom: stepY(range, middle - TIME_NUMBER_STEPS),
  }));
}

/** The y of a grand staff's top line (F5) and bottom line (G2), which its brace and system line join. */
export function grandStaffEnds(range: StaffRange): { top: number; bottom: number } {
  const lines = staffLines('grand');
  return { top: stepY(range, Math.max(...lines)), bottom: stepY(range, Math.min(...lines)) };
}

/** The step a dot after a head sits on: a head on a line has its dot in the space above, as sheet music writes it. */
export function dotStep(step: number): number {
  const isOnLine = step % 2 === 0;
  return isOnLine ? step + 1 : step;
}
