import type { MusicThreadMemory, NoteBeingBuilt } from './memory';

/** Whether `skip-notes` makes this note quiet: of every `factor` notes, only the first sounds. It counts the note. */
export function isSkipped(thread: MusicThreadMemory): boolean {
  const skip = thread.skip;
  if (skip === null) return false;
  const isFirst = skip.count % skip.factor === 0;
  skip.count += 1;
  return !isFirst;
}

/** The same note with nothing to play, so it keeps its time as a rest does. */
export function silenced(built: NoteBeingBuilt): NoteBeingBuilt {
  return { ...built, pitches: [], drums: [], neighbours: [], arpeggio: [] };
}

// Each block inside an arpeggio runs once per chord note, so a note with no pitch, like a rest, repeats too.
/** Inside `arpeggio`, a note plays once for each chord note, each time with that chord note's pitches. */
export function arpeggioParts(thread: MusicThreadMemory, built: NoteBeingBuilt): NoteBeingBuilt[] {
  if (thread.arpeggio.length === 0) return [built];
  return thread.arpeggio.map((_chordNote, index) => {
    const part = built.arpeggio[index];
    return {
      ...built,
      pitches: [...built.pitches, ...(part?.pitches ?? [])],
      // Inside `set-drum` a part's pitches play as drums, so its drums come along too.
      drums: [...built.drums, ...(part?.drums ?? [])],
      neighbours: [...built.neighbours, ...(part?.neighbours ?? [])],
      arpeggio: [],
    };
  });
}
