import { defineBlock } from '@rbs/plugin-api';
import { PITCH_SLOT } from '../block-slots';

// v3's solfege and note name blocks (PitchBlocks.js) as one plain value block: it shows only its pitch (04 §4.4).
export default defineBlock({
  name: 'fixed-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  plain: true,
  slots: { value: PITCH_SLOT },
  run: (_ctx, { value }) => value,
});
