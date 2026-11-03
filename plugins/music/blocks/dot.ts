import { defineBlock, divideFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import musicMemory from '../memory';

// One dot adds half the note again, two add a half and a quarter: 3/2, then 7/4 of the length.
function dotFactor(dots: number): Fraction {
  return makeFraction(2 ** (dots + 1) - 1, 2 ** dots);
}

export default defineBlock({
  name: 'dot',
  palette: 'rhythm',
  shape: 'holder',
  // A dotted 1/4 note lasts as long as 1/4 and 1/8 together.
  example: {
    name: 'music.dot',
    inside: {
      do: [
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { dots: { type: 'number', default: 1, rules: { min: 0, max: 4, whole: true } } },
  mouths: ['do'],
  // Dots inside dots add up: a dot inside a dot is two dots, 7/4 of the length, not 3/2 × 3/2.
  *run(ctx, { dots }) {
    const thread = ctx.memory(musicMemory);
    const before = { lengthFactor: thread.lengthFactor, dotCount: thread.dotCount };
    thread.dotCount = before.dotCount + dots;
    const withoutOuterDots = divideFractions(before.lengthFactor, dotFactor(before.dotCount));
    thread.lengthFactor = multiplyFractions(withoutOuterDots, dotFactor(thread.dotCount));
    const signal = yield* ctx.runMouth('do');
    thread.lengthFactor = before.lengthFactor;
    thread.dotCount = before.dotCount;
    return signal;
  },
});
