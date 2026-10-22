import { makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { MusicThreadMemory, NoteBeingBuilt } from './memory';

// The note's first part and its neighbour each last one neighbour value.
const NEIGHBOUR_PARTS = makeFraction(2, 1);

/** Whether `skip-notes` makes this note quiet: of every few notes, only the first sounds. It counts the note. */
export function isSkipped(thread: MusicThreadMemory): boolean {
  const skip = thread.skip;
  if (skip === null) return false;
  const isFirst = skip.count % skip.every === 0;
  skip.count += 1;
  return !isFirst;
}

/** The same note with nothing to play, so it keeps its time as a rest does. */
export function silenced(built: NoteBeingBuilt): NoteBeingBuilt {
  return { ...built, pitches: [], drums: [], neighbours: [], arpeggio: [] };
}

/** Inside `neighbour`, a note plays as three: its pitches, their neighbours, then its pitches again for the rest of its length. */
export function neighbourParts(thread: MusicThreadMemory, built: NoteBeingBuilt): NoteBeingBuilt[] {
  const neighbour = thread.neighbour;
  if (neighbour === null || built.neighbours.length === 0) return [built];
  const rest = subtractFractions(built.value, multiplyFractions(neighbour.value, NEIGHBOUR_PARTS));
  // A note too short for both parts plays as it is.
  if (rest.top <= 0) return [built];
  return [
    { ...built, value: neighbour.value, neighbours: [] },
    { value: neighbour.value, pitches: built.neighbours, drums: [], neighbours: [], arpeggio: [] },
    { value: rest, pitches: built.pitches, drums: [], neighbours: [], arpeggio: [] },
  ];
}

// v3 runs each block inside an arpeggio once per chord note, so a note with no pitch, like a rest, repeats too.
/** Inside `arpeggio`, a note plays once for each chord note, each time with that chord note's pitches. */
export function arpeggioParts(thread: MusicThreadMemory, built: NoteBeingBuilt): NoteBeingBuilt[] {
  if (thread.arpeggio.length === 0) return [built];
  return thread.arpeggio.map((_chordNote, index) => {
    const part = built.arpeggio[index];
    return {
      ...built,
      pitches: [...built.pitches, ...(part?.pitches ?? [])],
      neighbours: [...built.neighbours, ...(part?.neighbours ?? [])],
      arpeggio: [],
    };
  });
}
