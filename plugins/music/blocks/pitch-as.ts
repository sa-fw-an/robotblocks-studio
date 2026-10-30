import { defineBlock } from '@rbs/plugin-api';
import type { Tuning } from '../pitch-hertz';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from '../pitch-hertz';
import { pitchFact, PITCH_FACTS } from '../pitch-facts';
import { letterNameOf } from '../letter-name';
import { pitchToText } from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { pitchNumberOf } from '../pitch-numbers';
import { readPitch } from '../pitch-value';
import { settingsOf } from '../player';
import { placeOnScale } from '../scale-places';
import { tunedHertz } from '../tuned-hertz';
import { tuningOf } from '../thread-state';

function semitoneOfPitch(pitch: PitchValue | number, tuning: Tuning): number | undefined {
  return typeof pitch === 'number'
    ? semitoneFromHertz(pitch, tuning.a4)
    : semitoneOf(pitch, tuning);
}

// Hertz count as the pitch of their nearest semitone.
function namedPitch(pitch: PitchValue | number, semitone: number, tuning: Tuning): PitchValue {
  return typeof pitch === 'number' ? pitchFromSemitone(semitone, 'letters', tuning) : pitch;
}

function placeOfPitch(pitch: PitchValue | number, semitone: number, tuning: Tuning): number {
  return placeOnScale(namedPitch(pitch, semitone, tuning), tuning) ?? semitone;
}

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
      options: ['letter', 'solfege', 'hertz', 'pitch-number', ...PITCH_FACTS],
    },
  },
  // Gives a pitch as a letter name, a solfège name, hertz (in the temperament), a pitch number, or another pitch fact.
  run(ctx, { pitch, as }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const tuning = tuningOf(settingsOf(ctx), ctx.memory(musicMemory));
    const semitone = semitoneOfPitch(read, tuning);
    if (semitone === undefined) return ctx.fail('notPitch', { value: pitch });
    if (as === 'hertz') return typeof read === 'number' ? read : tunedHertz(read, tuning);
    if (as === 'pitch-number') {
      return pitchNumberOf(namedPitch(read, semitone, tuning), ctx.memory(musicMemory), tuning);
    }
    // A named pitch keeps its own spelling, so number-to-pitch 6 stays G♭, not F♯.
    const isSpelled = as === 'alphabet' && typeof read !== 'number';
    const place = placeOfPitch(read, semitone, tuning);
    const fact = isSpelled ? letterNameOf(read, tuning) : pitchFact(as, semitone, place, tuning);
    if (fact !== undefined) return fact;
    const style = as === 'solfege' ? 'solfege' : 'letters';
    return pitchToText(pitchFromSemitone(semitone, style, tuning));
  },
});
