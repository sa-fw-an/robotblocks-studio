import { defineBlock } from '@rbs/plugin-api';
import { intervalName } from '../interval-names';
import { lastInterval } from '../last-interval';

// Written in music notation, the same in every language, like ♯ and ♭.
const BELOW = '↓';

export default defineBlock({
  name: 'current-interval',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // As in v3, names the interval between the first two pitches of the last note: P5 for do and sol, P5↓ for do and fa below.
  run(ctx) {
    const { letterSteps, semitones } = lastInterval(ctx);
    const name = intervalName(letterSteps, semitones);
    return semitones < 0 ? `${name}${BELOW}` : name;
  },
});
