import { join } from 'node:path';
import { REPORT_FOLDER } from './settings.ts';

/** One sound as an app booked it. `hz` is null for a drum. Times are seconds from Play. */
export type HeardNote = {
  at: number;
  hz: number | null;
  length: number;
  // A plain name both apps share, like `piano` or `kick`.
  instrument: string;
  // Which turtle or thread played it.
  voice: string;
};

export type TurtleEnd = { name: string; x: number; y: number; heading: number };

/** What one app did with one example in the first seconds after Play. */
export type ExampleRecord = {
  notes: HeardNote[];
  printed: string[];
  // Our failed blocks, or v3's error messages.
  errors: string[];
  turtles: TurtleEnd[];
  // True when the program stopped by itself before the time ran out.
  isFinished: boolean;
  // Seconds the run lasted.
  endTime: number;
};

/** Our record also holds the drawing, as an SVG file, so the comparison can paint it like v3's canvas.
 * `earlierSvgs` holds the drawing after each whole second, for when v3 runs slower and gets less far. */
export type OurRecord = ExampleRecord & {
  svg: string;
  earlierSvgs: string[];
  placeholders: string[];
};

/** How long each example runs in each app, in seconds. */
export const EXAMPLE_SECONDS = 20;
export const EXAMPLES_FOLDER = join(REPORT_FOLDER, 'examples');
export const OURS_FOLDER = join(EXAMPLES_FOLDER, 'ours');

/** The file name an example's records and pictures share, like `hot-cross-buns`. */
export function slugOf(exampleFile: string): string {
  return exampleFile.replace(/\.json$/, '');
}
