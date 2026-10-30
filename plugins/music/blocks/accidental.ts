import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

// The semitones each choice raises or lowers a pitch's letter by (v3 ACCIDENTALVALUES).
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
  // Puts its sign on each pitch's own letter, like sharp and flat; natural, as in v3, leaves pitches alone.
  *run(ctx, { accidental }) {
    const semitones = ACCIDENTALS[accidental];
    if (semitones === undefined) return ctx.fail('notChoice', { value: accidental });
    return yield* runMouthWithPitchChange(ctx, { kind: 'accidental', semitones });
  },
});
