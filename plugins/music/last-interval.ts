import type { BlockCtx } from '@rbs/plugin-api';
import musicMemory from './memory';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { isSolfege, LETTERS, readPitchName, SOLFEGE } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { tuningForBlock } from './pitch-for-blocks';

const NOTES_PER_OCTAVE = 7;

// A letter, or fixed solfège, names its own step; movable solfège is spelled as a letter by the key first.
function letterSteps(pitch: PitchValue, tuning: Tuning): number {
  const name = readPitchName(pitch.name);
  if (name === undefined) return 0;
  if (!isSolfege(name)) return pitch.octave * NOTES_PER_OCTAVE + LETTERS.indexOf(name.base);
  if (!tuning.isMovableDo) return pitch.octave * NOTES_PER_OCTAVE + SOLFEGE.indexOf(name.base);
  const letter = pitchFromSemitone(semitoneOf(pitch, tuning) ?? 0, 'letters', tuning);
  return letterSteps(letter, tuning);
}

/** The interval v3 measures: from the first to the second pitch of the last note played, or of the note being built before any note has played. */
export function lastInterval(ctx: BlockCtx): { letterSteps: number; semitones: number } {
  const thread = ctx.memory(musicMemory);
  const pitches =
    thread.lastNotePitches.length > 0
      ? thread.lastNotePitches
      : (thread.building?.namedPitches ?? []);
  const [first, second = first] = pitches;
  if (first === undefined || second === undefined) return { letterSteps: 0, semitones: 0 };
  const tuning = tuningForBlock(ctx);
  return {
    letterSteps: letterSteps(second, tuning) - letterSteps(first, tuning),
    semitones: (semitoneOf(second, tuning) ?? 0) - (semitoneOf(first, tuning) ?? 0),
  };
}
