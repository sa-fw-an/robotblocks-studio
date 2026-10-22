import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

// The semitones each choice moves every pitch inside by (v3 ACCIDENTALVALUES).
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
  // As in v3, it moves each pitch inside by its semitones, like sharp and flat, so natural leaves pitches alone.
  *run(ctx, { accidental }) {
    const semitones = ACCIDENTALS[accidental];
    if (semitones === undefined) return ctx.fail('notChoice', { value: accidental });
    return yield* runMouthWithPitchChange(ctx, { kind: 'semitones', semitones });
  },
});
