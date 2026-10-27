import { defineBlock } from '@rbs/plugin-api';

// Inside a timbre block, how loud the next harmonic is, 0 to 1: the first partial is the note itself.
export default defineBlock({
  name: 'partial',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    weight: { type: 'number', default: 1, rules: { min: 0, max: 1 }, quickPicks: [0.25, 0.5, 1] },
  },
});
