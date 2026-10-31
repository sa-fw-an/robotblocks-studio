import type { HeardNote } from '../score/services';
import type { LiveNote } from './live-score';

/** A thread's notes as the `score` service's `writeHeard` takes them: what music sent, and the key, meter or tempo set before each. */
export function heardNotes(notes: readonly LiveNote[]): HeardNote[] {
  return notes.map((note) => ({
    pitches: note.pitches,
    drums: note.drums,
    block: note.block,
    start: note.wholeNotesPlayed,
    value: note.noteValue,
    at: note.start,
    seconds: note.length,
    ...(note.change === undefined ? {} : { change: note.change }),
  }));
}
