import { defineBlock } from '@rbs/plugin-api';

// Inside a timbre block, the instrument is an AM synth with this harmonicity (v3 amsynth).
export default defineBlock({
  name: 'am-synth',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    harmonicity: { type: 'number', default: 1, rules: { min: 0 }, quickPicks: [1, 2] },
  },
});
