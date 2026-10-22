import { defineBlock } from '@rbs/plugin-api';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import type { Inversion } from '../memory';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { runMouthWith } from '../run-mouth-with';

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
    const center = semitoneOfSlot(ctx, pitch, tuningForBlock(ctx));
    const inversions = [...ctx.memory(musicMemory).inversions, { center, style: chosen }];
    return yield* runMouthWith(ctx, 'inversions', inversions);
  },
});
