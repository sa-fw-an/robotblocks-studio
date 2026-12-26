import type { SungNote } from '../score/services';
import { isSameNote } from './notes-ahead';

// A run's times are not always exactly a render's; less than this can't be seen.
const SAME_TIME_SECONDS = 0.01;

type Followed = { ahead: readonly SungNote[]; notes: readonly SungNote[] };
// The window asks again many times between two notes, so the answer is kept with the notes played.
const followed = new WeakMap<readonly SungNote[], Followed>();

/** A thread's notes as the live run plays them: the ones played so far, then the ones known ahead, moved to where the
 * run is now. Once the run plays something else than was read ahead, only what it played. */
export function followNotes(
  played: readonly SungNote[],
  ahead: readonly SungNote[],
): readonly SungNote[] {
  const kept = followed.get(played);
  if (kept?.ahead === ahead) return kept.notes;
  const notes = joinNotes(played, ahead);
  followed.set(played, { ahead, notes });
  return notes;
}

function joinNotes(played: readonly SungNote[], ahead: readonly SungNote[]): readonly SungNote[] {
  const last = played.at(-1);
  if (last === undefined) return ahead;
  if (!played.every((note, index) => isSameNote(note, ahead[index]))) return played;
  const isOnTime = played.every(
    (note, index) => Math.abs(note.at - (ahead[index]?.at ?? 0)) < SAME_TIME_SECONDS,
  );
  // The very same list, so the lines made from it are made only once.
  if (isOnTime) return ahead;
  const late = last.at - (ahead[played.length - 1]?.at ?? 0);
  const coming = ahead.slice(played.length).map((note) => ({ ...note, at: note.at + late }));
  return [...played, ...coming];
}
