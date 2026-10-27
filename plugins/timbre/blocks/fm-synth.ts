import { defineBlock } from '@rbs/plugin-api';

// Inside a timbre block, the instrument is an FM synth with this modulation index (v3 fmsynth).
export default defineBlock({
  name: 'fm-synth',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    modulation: {
      type: 'number',
      default: 10,
      rules: { min: 0 },
      quickPicks: [1, 5, 10, 15, 20, 25],
    },
  },
});
