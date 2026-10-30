import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

// The sign each choice puts on a pitch's letter, in semitones (v3 ACCIDENTALVALUES).
const ACCIDENTALS: Record<string, number> = {
  natural: 0,
  sharp: 1,
  flat: -1,
  'double-sharp': 2,
  'double-flat': -2,
};

export default defineBlock({
  name: 'accidental',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    accidental: { type: 'dropdown', default: 'natural', options: Object.keys(ACCIDENTALS) },
  },
  mouths: ['do'],
  // v3's accidental override: its sign replaces each pitch's own, so natural fa♯ is fa. v3 added it, leaving fa♯.
  *run(ctx, { accidental }) {
    const sign = ACCIDENTALS[accidental];
    if (sign === undefined) return ctx.fail('notChoice', { value: accidental });
    return yield* runMouthWithPitchChange(ctx, { kind: 'set-accidental', accidental: sign });
  },
});
