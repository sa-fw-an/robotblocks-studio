import type { NewBlock } from '@rbs/plugin-api';
import type { PreviewStep } from '../sound/services';
import { splitAtRests } from './slide-path';
import type { SlideStep } from './slide-path';
import { toneFor } from './slider-tones';

const SIXTEENTHS_PER_WHOLE_NOTE = 16;
const GLIDE_LENGTH = '1/16';
// Hertz keep two decimals, as the label shows.
const HUNDREDTHS = 100;

function greatestDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestDivisor(right, left % right);
}

// 4 sixteenths is `1/4`, as a note value slot saves it.
function noteValueText(sixteenths: number): string {
  const divisor = greatestDivisor(sixteenths, SIXTEENTHS_PER_WHOLE_NOTE);
  return `${String(sixteenths / divisor)}/${String(SIXTEENTHS_PER_WHOLE_NOTE / divisor)}`;
}

/** A note of this value at a frequency, or a rest for null. */
export function noteBlock(hz: number | null, value: string): NewBlock {
  const inside: NewBlock =
    hz === null
      ? { name: 'music.rest' }
      : { name: 'music.hertz', slots: { hz: Math.round(hz * HUNDREDTHS) / HUNDREDTHS } };
  return { name: 'music.note', slots: { value }, inside: { do: [inside] } };
}

/** The recording as blocks: each slide in a `glide`, whose notes slide into each other, and the rests between. */
export function recordingBlocks(steps: readonly SlideStep[]): NewBlock[] {
  return splitAtRests(steps).flatMap((part) => {
    const notes = part.map(({ hz, sixteenths }) => noteBlock(hz, noteValueText(sixteenths)));
    if (notes.length === 1) return notes;
    return [{ name: 'music.glide', slots: { length: GLIDE_LENGTH }, inside: { do: notes } }];
  });
}

/** The recording as Play sounds it, sliding as its blocks will. */
export function recordingPreview(
  steps: readonly SlideStep[],
  sixteenthSeconds: number,
): PreviewStep[] {
  return steps.map(({ hz, sixteenths }, index) => {
    const seconds = sixteenths * sixteenthSeconds;
    if (hz === null) return { seconds, notes: [], hits: [] };
    const fromHz = steps[index - 1]?.hz ?? null;
    const glide = fromHz === null ? {} : { glide: { fromHz, seconds: sixteenthSeconds } };
    return { seconds, notes: [{ ...toneFor(hz), length: seconds, ...glide }], hits: [] };
  });
}
