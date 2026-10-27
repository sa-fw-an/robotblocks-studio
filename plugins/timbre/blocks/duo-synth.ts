import { defineBlock } from '@rbs/plugin-api';

// Inside a timbre block, the instrument is a duo synth: two voices with this vibrato (v3 duosynth).
export default defineBlock({
  name: 'duo-synth',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    rate: { type: 'number', default: 10, rules: { min: 0 }, quickPicks: [5, 10, 20] },
    intensity: { type: 'number', default: 5, rules: { min: 0, max: 100 }, quickPicks: [5, 10, 50] },
  },
});
