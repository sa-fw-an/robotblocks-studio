import type { MusicThreadMemory, NoteNotation } from './memory';

/** The markings sheet music writes on a note, from the Holders around it when it is planned. */
export function notationOf(thread: MusicThreadMemory): NoteNotation {
  const crescendo = thread.crescendo;
  return {
    articulation: thread.articulation?.kind ?? null,
    hairpin: crescendo > 0 ? 'crescendo' : crescendo < 0 ? 'decrescendo' : null,
    isAccented: thread.isAccented,
  };
}

/** The markings as `music.notePlayed` carries them: only the ones a note has, so a plain note's message stays as it was. */
export function notationFields(notation: NoteNotation) {
  return {
    ...(notation.articulation === null ? {} : { articulation: notation.articulation }),
    ...(notation.hairpin === null ? {} : { hairpin: notation.hairpin }),
    ...(notation.isAccented ? { isAccented: true } : {}),
  };
}
