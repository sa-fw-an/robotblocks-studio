import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'current-mode',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // The mode of this thread's key, as `set-key` saves it, like major, or a name from `define-mode`.
  run: (ctx) => tuningForBlock(ctx).key.mode,
});
