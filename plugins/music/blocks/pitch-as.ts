import { defineBlock } from '@rbs/plugin-api';
import type { Tuning } from '../pitch-hertz';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import type { MusicThreadMemory } from '../memory';
import { tuningForBlock } from '../pitch-for-blocks';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from '../pitch-hertz';
import { pitchFact, PITCH_FACTS } from '../pitch-facts';
import { letterPitch } from '../letter-name';
import { pitchToText } from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { customNumberOfHertz, customStepsPerOctave, pitchNumberOf } from '../pitch-numbers';
import { readPitch } from '../pitch-value';
import { placeOnScale } from '../scale-places';
import { tunedHertz } from '../tuned-hertz';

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

// In a custom temperament of other than 12 steps, hertz count as their nearest step.
function pitchNumberOfRead(
  read: PitchValue | number,
  semitone: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  if (typeof read === 'number' && customStepsPerOctave(tuning) !== undefined) {
    return customNumberOfHertz(read, thread, tuning);
  }
  return pitchNumberOf(namedPitch(read, semitone, tuning), thread, tuning);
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
    const tuning = tuningForBlock(ctx);
    const semitone = semitoneOfPitch(read, tuning);
    if (semitone === undefined) return ctx.fail('notPitch', { value: pitch });
    if (as === 'hertz') return typeof read === 'number' ? read : tunedHertz(read, tuning);
    if (as === 'pitch-number')
      return pitchNumberOfRead(read, semitone, ctx.memory(musicMemory), tuning);
    // A named pitch keeps its own spelling, so number-to-pitch 6 stays G♭, not F♯.
    const isSpelled = as === 'alphabet' && typeof read !== 'number';
    const place = placeOfPitch(read, semitone, tuning);
    const fact = isSpelled
      ? letterPitch(read, tuning).name
      : pitchFact(as, semitone, place, tuning);
    if (fact !== undefined) return fact;
    const style = as === 'solfege' ? 'solfege' : 'letters';
    return pitchToText(pitchFromSemitone(semitone, style, tuning));
  },
});
