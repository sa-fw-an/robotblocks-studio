import { defineBlock } from '@rbs/plugin-api';
import { PITCH_MEASURERS } from '../block-slots';
import { addHertz } from '../add-pitch';
import {
  customHertzOfNumber,
  customStepsPerOctave,
  edoPitchOfNumber,
  semitoneOfNumber,
} from '../pitch-numbers';
import { edoStepsPerOctave } from '../edo-steps';
import musicMemory from '../memory';
import { pitchFromSemitone } from '../pitch-hertz';
import { addPitchFromBlock, tuningForBlock } from '../pitch-for-blocks';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'pitch-number',
  palette: 'pitch',
  shape: 'command',
  slots: {
    number: {
      type: 'number',
      default: 7,
      rules: { whole: true },
      quickPicks: [0, 4, 7, 12],
      whenBroken: 'fix',
    },
  },
  belongsInside: ['music.note', 'music.define-mode', ...PITCH_MEASURERS],
  // 0 is C4 (until `set-pitch-number-offset`) and each step a semitone, so 7 is G4; in `equal-19` each is a 19th of an octave.
  // Named in solfège, so the trace is the same for every user; the pitch-names setting only changes the view.
  *run(ctx, { number }) {
    const thread = ctx.memory(musicMemory);
    const tuning = tuningForBlock(ctx);
    // A custom temperament's own steps play as hertz, except inside define-mode, which counts semitones.
    if (customStepsPerOctave(tuning) !== undefined && thread.definingMode === null) {
      const player = playerForBlock(ctx);
      const hz = customHertzOfNumber(number, thread, tuning);
      return yield* addToNote(player, (note) => {
        addHertz(player, note, hz);
      });
    }
    const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
    const pitch =
      stepsPerOctave === undefined
        ? pitchFromSemitone(semitoneOfNumber(number, thread, tuning), 'solfege', tuning, 'flat')
        : edoPitchOfNumber(number, thread, tuning, stepsPerOctave);
    yield* addPitchFromBlock(ctx, pitch);
  },
});
