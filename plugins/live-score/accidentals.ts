import type { ScoreKey } from '../score/services';
import { findTies } from './written-notes';
import type { PlannedNote, PlannedSound } from './written-notes';

/** The sign written for each count of sharps (more than 0) or flats; 0 is a natural. */
export const ACCIDENTAL_SIGNS: Record<number, string> = {
  [-2]: '𝄫',
  [-1]: '♭',
  0: '♮',
  1: '♯',
  2: '𝄪',
};

// The order sharps are added to a key signature; flats come in the other order.
const SHARP_ORDER = 'FCGDAEB';
const LETTERS_PER_FIFTH_CYCLE = 7;

/** How many semitones a key signature raises (1) or lowers (-1) a letter, like 1 for F in G major. */
function keyAlter(key: ScoreKey, letter: string): number {
  const index = SHARP_ORDER.indexOf(letter);
  return Math.floor((key.fifths - index + LETTERS_PER_FIFTH_CYCLE - 1) / LETTERS_PER_FIFTH_CYCLE);
}

/** The sounds a tie ends on: those on the same step as a tied sound of the note before. */
export function tieEndSounds(notes: readonly PlannedNote[]): Set<PlannedSound> {
  const ends = new Set<PlannedSound>();
  for (const [from, to] of findTies(notes)) {
    const tiedSteps = from.sounds.filter((sound) => sound.isTiedOn).map((sound) => sound.step);
    for (const sound of to.sounds) if (tiedSteps.includes(sound.step)) ends.add(sound);
  }
  return ends;
}

// A note tied over a bar line needs none, and its sign doesn't carry on (Gould, "Behind Bars").
/** Sets the accidental each pitch is drawn with: only where the key signature and the bar so far don't already give it, with a natural to cancel. Notes of several parts on one staff pass the ends of each part's own ties. */
export function markAccidentals(
  notes: readonly PlannedNote[],
  tieEnds: ReadonlySet<PlannedSound> = tieEndSounds(notes),
): void {
  let inForce = new Map<number, number>();
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    if (note.bar !== before?.bar || note.written.change?.key !== undefined) inForce = new Map();
    for (const sound of note.sounds) {
      const pitch = sound.pitch;
      if (pitch === undefined || tieEnds.has(sound)) continue;
      const alter = inForce.get(sound.step) ?? keyAlter(note.key, pitch.step);
      if (pitch.alter !== alter) sound.sign = pitch.alter;
      inForce.set(sound.step, pitch.alter);
    }
  });
}
