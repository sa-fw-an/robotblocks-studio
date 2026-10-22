import { defineBlock } from '@rbs/plugin-api';
import { lastInterval } from '../last-interval';

export default defineBlock({
  name: 'interval-number',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  // As in v3: the semitones between the first two pitches of the last note, like 7 for do and sol; 0 for a single pitch.
  run: (ctx) => Math.abs(lastInterval(ctx).semitones),
});
