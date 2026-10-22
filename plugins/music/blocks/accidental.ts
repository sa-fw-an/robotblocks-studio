import { defineBlock } from '@rbs/plugin-api';
import { runMouthWith } from '../run-mouth-with';

// The sharps (more than 0) or flats each choice gives every pitch inside.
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
  // Replaces each pitch's own sharp or flat: inside `natural`, fa# plays as fa.
  *run(ctx, { accidental }) {
    const sharps = ACCIDENTALS[accidental];
    if (sharps === undefined) return ctx.fail('notChoice', { value: accidental });
    return yield* runMouthWith(ctx, 'accidentalOverride', sharps);
  },
});
