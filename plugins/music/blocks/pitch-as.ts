import { defineBlock } from '@rbs/plugin-api';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from '../pitch-hertz';
import { pitchToText } from '../pitch-names';
import { readPitch } from '../pitch-value';
import { settingsOf } from '../player';
import { tunedHertz } from '../temperaments';
import { tuningOf } from '../thread-state';

export default defineBlock({
  name: 'pitch-as',
  palette: 'pitch',
  shape: 'value',
  gives: 'anything',
  slots: {
    pitch: PITCH_SLOT,
    as: {
      type: 'dropdown',
      default: 'letter',
      options: ['letter', 'solfege', 'hertz', 'pitch-number'],
    },
  },
  // Gives a pitch as a letter name, a solfège name, hertz (in the temperament), or a pitch number.
  run(ctx, { pitch, as }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const tuning = tuningOf(settingsOf(ctx), ctx.memory(musicMemory));
    const semitone =
      typeof read === 'number' ? semitoneFromHertz(read, tuning.a4) : semitoneOf(read, tuning);
    if (semitone === undefined) return ctx.fail('notPitch', { value: pitch });
    if (as === 'hertz' && typeof read === 'number') return read;
    if (as === 'hertz') return tunedHertz(semitone, tuning.temperament, tuning.a4);
    if (as === 'pitch-number') return semitone - ctx.memory(musicMemory).pitchNumberZero;
    const style = as === 'solfege' ? 'solfege' : 'letters';
    return pitchToText(pitchFromSemitone(semitone, style, tuning));
  },
});
