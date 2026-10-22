import { defineBlock } from '@rbs/plugin-api';

const PERCENT = { min: 0, max: 100 };

// Inside a timbre block, how each note fades in and out, 0 to 100 as in v3: times in hundredths of a second.
export default defineBlock({
  name: 'envelope',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['timbre.timbre'],
  slots: {
    attack: { type: 'number', default: 1, rules: PERCENT },
    decay: { type: 'number', default: 50, rules: PERCENT },
    sustain: { type: 'number', default: 60, rules: PERCENT },
    release: { type: 'number', default: 1, rules: PERCENT },
  },
});
