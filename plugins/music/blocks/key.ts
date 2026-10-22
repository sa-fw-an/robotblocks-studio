import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';
import { pitchNameToText } from '../pitch-names';

export default defineBlock({
  name: 'key',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // The tonic of this thread's key written with ♯ and ♭, as v3 gives it, like C or B♭.
  run: (ctx) => pitchNameToText(tuningForBlock(ctx).key.tonic),
});
