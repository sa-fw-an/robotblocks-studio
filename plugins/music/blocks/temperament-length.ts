import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'temperament-length',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  // How many steps the temperament has in one octave: 12 for equal, 31 for equal-31.
  run: (ctx) => tuningForBlock(ctx).temperament.ratios.length,
});
