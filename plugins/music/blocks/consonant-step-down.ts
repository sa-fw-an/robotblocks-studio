import { defineBlock } from '@rbs/plugin-api';
import { scaleStepSize } from '../pitch-for-blocks';

export default defineBlock({
  name: 'consonant-step-down',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Semitones down from the last pitch to the note of the key's scale below it, less than 0: -1 after do.
  run: (ctx) => scaleStepSize(ctx, -1),
});
