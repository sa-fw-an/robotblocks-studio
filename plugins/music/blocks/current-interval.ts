import { defineBlock } from '@rbs/plugin-api';
import { intervalInWords } from '../interval-words';
import { lastInterval } from '../last-interval';

export default defineBlock({
  name: 'current-interval',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // As in v3, names the interval between the first two pitches of the last note: Perfect fifth for do and sol.
  run(ctx) {
    const { letterSteps, semitones } = lastInterval(ctx);
    return intervalInWords(letterSteps, semitones);
  },
});
