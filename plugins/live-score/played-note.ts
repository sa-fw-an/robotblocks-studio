import type { BlockId } from '@rbs/plugin-api';
import type { LiveNote, LiveScore } from './live-score';

/** A note that played, and the notes its thread played after it, in order. */
export type PlayedNote = { note: LiveNote; after: LiveNote[] };

/** The note this note block played that was sounding at this run time, and the notes after it in its thread. A tied head starts inside its note. */
export function findPlayedNote(
  score: LiveScore,
  noteBlock: BlockId,
  at: number,
): PlayedNote | undefined {
  for (const thread of score.threads) {
    const index = thread.notes.findIndex(
      (note) => note.block === noteBlock && note.start <= at && at < note.start + note.length,
    );
    const note = thread.notes[index];
    if (note !== undefined) return { note, after: thread.notes.slice(index + 1) };
  }
  return undefined;
}
