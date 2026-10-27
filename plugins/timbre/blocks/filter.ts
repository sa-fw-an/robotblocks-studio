import { defineBlock } from '@rbs/plugin-api';
import { FILTER_KINDS, ROLLOFFS } from '../design-parts';

// Inside a timbre block, each note plays through this filter, after any filter above it (v3 filter).
export default defineBlock({
  name: 'filter',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    type: { type: 'dropdown', default: 'highpass', options: FILTER_KINDS },
    rolloff: { type: 'number', default: -12, rules: { allowed: ROLLOFFS }, quickPicks: ROLLOFFS },
    frequency: { type: 'number', default: 392, rules: { more: 0 }, quickPicks: [196, 392, 784] },
  },
});
