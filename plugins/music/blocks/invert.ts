import { defineBlock } from '@rbs/plugin-api';
import { PITCH_SLOT } from '../block-slots';
import type { Inversion } from '../memory';
import { pitchOfSlot, placeOfSlot, semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { runMouthWithPitchChange } from '../run-mouth-with';

const STYLES: readonly Inversion['style'][] = ['even', 'odd', 'scalar'];

export default defineBlock({
  name: 'invert',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    pitch: PITCH_SLOT,
    style: { type: 'dropdown', default: 'even', options: STYLES },
  },
  mouths: ['do'],
  // Mirrors each pitch inside around this pitch: around sol 4, la 4 plays as fa 4.
  *run(ctx, { pitch, style }) {
    const chosen = STYLES.find((name) => name === style);
    if (chosen === undefined) return ctx.fail('notChoice', { value: style });
    const tuning = tuningForBlock(ctx);
    const center =
      chosen === 'scalar' ? placeOfSlot(ctx, pitch, tuning) : semitoneOfSlot(ctx, pitch, tuning);
    const centerPitch = pitchOfSlot(ctx, pitch, tuning);
    return yield* runMouthWithPitchChange(ctx, {
      kind: 'invert',
      inversion: { center, centerPitch, style: chosen },
    });
  },
});
