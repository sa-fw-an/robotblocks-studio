import { defineBlock } from '@rbs/plugin-api';
import type { Tuning } from '../pitch-hertz';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from '../pitch-hertz';
import { pitchFact, PITCH_FACTS } from '../pitch-facts';
import {
  LETTERS,
  pitchNameToText,
  pitchToText,
  readPitchName,
  SOLFEGE,
  writePitchName,
} from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { readPitch } from '../pitch-value';
import { settingsOf } from '../player';
import { tunedHertz } from '../tuned-hertz';
import { tuningOf } from '../thread-state';

// A named pitch keeps its own spelling, as v3's alphabet does, so number-to-pitch 6 stays G♭, not F♯.
function spelledLetterName(pitch: PitchValue | number, tuning: Tuning): string | undefined {
  if (typeof pitch === 'number' || tuning.isMovableDo) return undefined;
  const name = readPitchName(pitch.name);
  if (name === undefined) return undefined;
  const solfegeIndex = SOLFEGE.indexOf(name.base);
  const base = solfegeIndex === -1 ? name.base : (LETTERS[solfegeIndex] ?? name.base);
  return pitchNameToText(writePitchName({ base, accidental: name.accidental }));
}

function semitoneOfPitch(pitch: PitchValue | number, tuning: Tuning): number | undefined {
  return typeof pitch === 'number'
    ? semitoneFromHertz(pitch, tuning.a4)
    : semitoneOf(pitch, tuning);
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
  // Gives a pitch as a letter name, a solfège name, hertz (in the temperament), a pitch number, or one of v3's pitch converter facts.
  run(ctx, { pitch, as }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const tuning = tuningOf(settingsOf(ctx), ctx.memory(musicMemory));
    const semitone = semitoneOfPitch(read, tuning);
    if (semitone === undefined) return ctx.fail('notPitch', { value: pitch });
    if (as === 'hertz') return typeof read === 'number' ? read : tunedHertz(read, tuning);
    if (as === 'pitch-number') return semitone - ctx.memory(musicMemory).pitchNumberZero;
    const spelled = as === 'alphabet' ? spelledLetterName(read, tuning) : undefined;
    const fact = spelled ?? pitchFact(as, semitone, tuning);
    if (fact !== undefined) return fact;
    const style = as === 'solfege' ? 'solfege' : 'letters';
    return pitchToText(pitchFromSemitone(semitone, style, tuning));
  },
});
