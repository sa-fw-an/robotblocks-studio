import { subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicThreadMemory, TempoStretch } from './memory';

const SECONDS_PER_MINUTE = 60;
// A tempo counts quarter notes per minute, and a note value counts whole notes.
export const QUARTERS_PER_WHOLE_NOTE = 4;

/** How long a note value lasts at a tempo, from the exact fraction in one step (07 §6.3). */
export function secondsFor(noteValue: Fraction, bpm: number): number {
  const quarterNotes = noteValue.top * QUARTERS_PER_WHOLE_NOTE;
  return (quarterNotes * SECONDS_PER_MINUTE) / (noteValue.bottom * bpm);
}

/** The run time, in seconds, of a place in the music, worked out fresh from the stretch's start, so errors never add up. */
export function secondsAt(stretch: TempoStretch, wholeNotes: Fraction): number {
  return (
    stretch.seconds + secondsFor(subtractFractions(wholeNotes, stretch.wholeNotes), stretch.bpm)
  );
}

// A new stretch starts when the tempo changes, or when something else, like a wait in seconds, moved the time.
/** The tempo stretch a note starting at run time `startTime` is in, starting a new one when needed (07 §6.3). */
export function stretchAt(memory: MusicThreadMemory, startTime: number, bpm: number): TempoStretch {
  const stretch = memory.stretch;
  const isSameTempo = stretch !== null && stretch.bpm === bpm;
  if (isSameTempo && secondsAt(stretch, memory.wholeNotesPlayed) === startTime) return stretch;
  const fresh = { seconds: startTime, wholeNotes: memory.wholeNotesPlayed, bpm };
  memory.stretch = fresh;
  return fresh;
}
