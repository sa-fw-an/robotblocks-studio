import { defineBlock } from '@rbs/plugin-api';

// The semitones of each named interval (v3 musicutils-constants.js INTERVALVALUES).
const INTERVAL_SEMITONES: Record<string, number> = {
  'perfect-1': 0,
  'diminished-2': 0,
  'augmented-1': 1,
  'chromatic-semitone': 1,
  'minor-2': 1,
  'major-2': 2,
  'whole-tone': 2,
  'diminished-3': 2,
  'augmented-2': 3,
  'minor-3': 3,
  'major-3': 4,
  'diminished-4': 4,
  'augmented-3': 5,
  'perfect-4': 5,
  'augmented-4': 6,
  'diminished-5': 6,
  'perfect-5': 7,
  'diminished-6': 7,
  'augmented-5': 8,
  'minor-6': 8,
  'major-6': 9,
  'diminished-7': 9,
  'augmented-6': 10,
  'minor-7': 10,
  'major-7': 11,
  'diminished-8': 11,
  'diminished-octave': 11,
  'augmented-7': 12,
  'perfect-8': 12,
  octave: 12,
  'augmented-8': 13,
};

export default defineBlock({
  name: 'interval-name',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: {
    interval: { type: 'dropdown', default: 'perfect-5', options: Object.keys(INTERVAL_SEMITONES) },
  },
  // v3's interval name: the semitones of a named interval, to plug into semitone interval or transpose.
  run(ctx, { interval }) {
    return INTERVAL_SEMITONES[interval] ?? ctx.fail('notChoice', { value: interval });
  },
});
