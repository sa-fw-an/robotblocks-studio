import { defineBlock } from '@rbs/plugin-api';
import { NOTE_NAMES, OCTAVES } from '../center-pitch';
import { customSampleInstrument } from '../read-samples';

// v3's customsample: plugged into set instrument, it plays this sound file as an instrument. The
// file slot is v3's audiofile block. No file chosen plays a simple synth, so a converted example still runs.
export default defineBlock({
  name: 'custom-sample',
  palette: 'music.tone',
  shape: 'value',
  gives: 'text',
  slots: {
    file: { type: 'file', default: { asset: '' }, options: { kind: 'audio' } },
    pitch: { type: 'dropdown', default: 'C', options: NOTE_NAMES },
    octave: { type: 'number', default: 4, rules: { allowed: OCTAVES }, quickPicks: [3, 4, 5] },
  },
  run(_ctx, { file, pitch, octave }) {
    return customSampleInstrument(file, pitch, octave);
  },
});
