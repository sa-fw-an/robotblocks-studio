import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import { edoPitchOfNumber, semitoneOfNumber } from '../pitch-numbers';
import { edoStepsPerOctave } from '../edo-steps';
import musicMemory from '../memory';
import { pitchFromSemitone } from '../pitch-hertz';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { tuningOf } from '../thread-state';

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
  belongsInside: ['music.note'],
  // 0 is C4 (until `set-pitch-number-offset`) and each step a semitone, so 7 is G4; in `equal-19` each is a 19th of an octave.
  // Named in solfège, so the trace is the same for every user; the pitch-names setting only changes the view (12 §11).
  *run(ctx, { number }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const tuning = tuningOf(player.settings, thread);
    const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
    const pitch =
      stepsPerOctave === undefined
        ? pitchFromSemitone(semitoneOfNumber(number, thread, tuning), 'solfege', tuning, 'flat')
        : edoPitchOfNumber(number, thread, tuning, stepsPerOctave);
    yield* addToNote(player, (note) => {
      addPitch(player.settings, thread, note, pitch);
    });
  },
});
