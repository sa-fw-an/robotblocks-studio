import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'key',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // The tonic of this thread's key, as `set-key` saves it, like C or F#.
  run: (ctx) => tuningForBlock(ctx).key.tonic,
});
