import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'mode-length',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  // How many notes the key's scale has in one octave: 7 for major.
  run: (ctx) => tuningForBlock(ctx).scale.offsets.length,
});
