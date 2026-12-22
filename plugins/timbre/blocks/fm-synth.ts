import { defineBlock } from '@rbs/plugin-api';

// Inside a timbre block, the instrument is an FM synth with this modulation index and harmonicity.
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
    // The same as the ready-made FM instrument, sound.fm.
    harmonicity: { type: 'number', default: 1, rules: { min: 0 }, quickPicks: [1, 2, 3] },
  },
});
