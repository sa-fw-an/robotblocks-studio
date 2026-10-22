import { defineBlock } from '@rbs/plugin-api';
import { VOLUME_SLOT } from '../block-slots';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'set-volume',
  palette: 'volume',
  shape: 'holder',
  slots: { volume: VOLUME_SLOT },
  mouths: ['do'],
  *run(ctx, { volume }) {
    return yield* runMouthWith(ctx, 'volume', volume);
  },
});
