import { addFractions, fractionToNumber, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { PlayedThread } from './played-notes';

// A late start is written to the nearest sixteenth note, so the rest before it is plain to read.
const NEAREST_BOTTOM = 16;

// How far the first thread was in the music when this one started, counted from its note then at its speed.
function restBefore(thread: PlayedThread, first: PlayedThread): Fraction {
  const { startedAt } = thread;
  const note = first.notes.findLast((each) => each.at <= startedAt) ?? first.notes[0];
  if (note === undefined || note.seconds === 0 || startedAt <= first.startedAt) {
    return makeFraction(0, 1);
  }
  const notesPassed = (startedAt - note.at) / note.seconds;
  const place = fractionToNumber(note.start) + notesPassed * fractionToNumber(note.value);
  return makeFraction(Math.max(0, Math.round(place * NEAREST_BOTTOM)), NEAREST_BOTTOM);
}

/** Moves the notes of each stack that started after the first one, as on a broadcast, to their place in the first one's music, so a rest comes before them. */
export function placeLateStarts(threads: readonly PlayedThread[]): PlayedThread[] {
  const [first] = threads;
  if (first === undefined) return [];
  return threads.map((thread) => {
    const rest = restBefore(thread, first);
    const notes = thread.notes.map((note) => ({ ...note, start: addFractions(note.start, rest) }));
    return { ...thread, notes };
  });
}
