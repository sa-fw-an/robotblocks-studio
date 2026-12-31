import type { BlockCtx } from '@rbs/plugin-api';
import { letterPitch, letterSteps } from './letter-name';
import { semitoneOf } from './pitch-hertz';
import { playedNotesMemory, tuningForBlock } from './pitch-for-blocks';

/** The interval the interval blocks measure: from the first to the second pitch of the last note played, or of the note being built before any note has played. */
export function lastInterval(ctx: BlockCtx): { letterSteps: number; semitones: number } {
  const thread = playedNotesMemory(ctx);
  const pitches =
    thread.lastNotePitches.length > 0
      ? thread.lastNotePitches
      : (thread.building?.namedPitches ?? []);
  const [first, second = first] = pitches;
  if (first === undefined || second === undefined) return { letterSteps: 0, semitones: 0 };
  const tuning = tuningForBlock(ctx);
  return {
    letterSteps: letterSteps(letterPitch(second, tuning)) - letterSteps(letterPitch(first, tuning)),
    semitones: (semitoneOf(second, tuning) ?? 0) - (semitoneOf(first, tuning) ?? 0),
  };
}
