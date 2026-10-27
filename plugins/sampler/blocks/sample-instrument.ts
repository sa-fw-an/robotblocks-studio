import { defineBlock } from '@rbs/plugin-api';
import { NOTE_NAMES, OCTAVES } from '../center-pitch';

// Wherever it sits, it makes the instrument `sampler.<name>` from a sound file recorded at this pitch (v3 customsample).
export default defineBlock({
  name: 'sample-instrument',
  palette: 'music.tone',
  shape: 'command',
  belongsInside: ['sampler.sampler'],
  slots: {
    name: { type: 'text', default: 'sample', rules: { notEmpty: true } },
    file: { type: 'file', default: { asset: '' }, options: { kind: 'audio' } },
    pitch: { type: 'dropdown', default: 'C', options: NOTE_NAMES },
    octave: { type: 'number', default: 4, rules: { allowed: OCTAVES }, quickPicks: [3, 4, 5] },
  },
});
