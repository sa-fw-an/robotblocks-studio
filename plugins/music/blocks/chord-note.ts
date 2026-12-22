import { defineBlock } from '@rbs/plugin-api';
import { lettersOf } from '../chords';
import musicMemory from '../memory';

export default defineBlock({
  name: 'chord-note',
  palette: 'intervals',
  shape: 'command',
  slots: {
    steps: { type: 'number', default: 0, rules: { whole: true }, quickPicks: [0, 2, 4, 6] },
    semitones: { type: 'number', default: 0, rules: { whole: true }, quickPicks: [0, 3, 4, 7, 10] },
  },
  belongsInside: ['music.define-chord'],
  // Scale steps follow the key and semitones never do. With both, the semitones count from the scale step.
  run(ctx, { steps, semitones }) {
    const { definingChord } = ctx.memory(musicMemory);
    definingChord?.push({ steps, semitones, letters: lettersOf(semitones) });
  },
});
