import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { pitchOfNumber, tuningForBlock } from '../pitch-for-blocks';
import { customHertzOfNumber, customStepsPerOctave } from '../pitch-numbers';

export default defineBlock({
  name: 'number-to-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  slots: { number: { type: 'number', default: 7 } },
  // The same pitch `pitch-number` plays for this number: 7 is sol 4, and so is 6.5.
  // A custom temperament's steps have no names, so there it gives the step's hertz.
  run(ctx, { number }) {
    const tuning = tuningForBlock(ctx);
    const wholeNumber = Math.round(number);
    if (customStepsPerOctave(tuning) === undefined) return pitchOfNumber(ctx, wholeNumber);
    return customHertzOfNumber(wholeNumber, ctx.memory(musicMemory), tuning);
  },
});
