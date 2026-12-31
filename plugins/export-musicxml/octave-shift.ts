import type { ScorePart } from '../score/services';

// MusicXML allows a pitch only octaves 0 to 9.
const HIGHEST_OCTAVE = 9;

/** How many octaves above its written notes a part sounds, so that its notes fit MusicXML's octaves:
 * 1 for a part that reaches octave 10, less than 0 for one that goes below octave 0. */
export function octaveShiftOf(part: ScorePart): number {
  let highest = 0;
  let lowest = 0;
  const notes = part.measures.flatMap((measure) => measure.notes);
  for (const { octave } of notes.flatMap((note) => note.pitches)) {
    highest = Math.max(highest, octave);
    lowest = Math.min(lowest, octave);
  }
  return highest > HIGHEST_OCTAVE ? highest - HIGHEST_OCTAVE : lowest;
}

/** The part with every note written this many octaves lower than it sounds. */
export function writtenBelow(part: ScorePart, octaves: number): ScorePart {
  const measures = part.measures.map((measure) => ({
    ...measure,
    notes: measure.notes.map((note) => ({
      ...note,
      pitches: note.pitches.map((pitch) => ({ ...pitch, octave: pitch.octave - octaves })),
    })),
  }));
  return { ...part, measures };
}
