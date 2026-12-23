import { defineBlock } from '@rbs/plugin-api';
import { INTERVAL_SEMITONES } from '../interval-semitones';

export default defineBlock({
  name: 'interval-name',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: {
    interval: { type: 'dropdown', default: 'perfect-5', options: Object.keys(INTERVAL_SEMITONES) },
  },
  // The semitones of a named interval, to plug into semitone interval or transpose.
  run(ctx, { interval }) {
    return INTERVAL_SEMITONES[interval] ?? ctx.fail('notChoice', { value: interval });
  },
});
