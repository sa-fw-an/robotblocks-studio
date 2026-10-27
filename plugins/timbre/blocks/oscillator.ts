import { defineBlock } from '@rbs/plugin-api';
import { WAVES } from '../design-parts';

// Inside a timbre block, the instrument is a synth of this wave and its first partials (v3 oscillator).
export default defineBlock({
  name: 'oscillator',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    type: { type: 'dropdown', default: 'triangle', options: WAVES },
    partials: { type: 'number', default: 6, rules: { min: 0, whole: true }, quickPicks: [0, 2, 6] },
  },
});
