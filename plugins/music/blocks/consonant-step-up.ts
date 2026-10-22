import { defineBlock } from '@rbs/plugin-api';
import { scaleStepSize } from '../pitch-for-blocks';

export default defineBlock({
  name: 'consonant-step-up',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Semitones up from the last pitch to the next note of the key's scale: 2 after sol in C major.
  run: (ctx) => scaleStepSize(ctx, 1),
});
