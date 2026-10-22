import { fractionToText, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction, WheelRing } from '@rbs/plugin-api';

// The note wheel: 1/1 to 1/64 on the inside, then plain, dotted or triplet (11 §5.5).
const NOTE_RING = 0;
const NOTE_BOTTOMS = [1, 2, 4, 8, 16, 32, 64];
// A dot makes a note half as long again; a triplet fits three notes in the time of two.
const KIND_FACTORS: Record<string, Fraction> = {
  plain: makeFraction(1, 1),
  dotted: makeFraction(3, 2),
  triplet: makeFraction(2, 3),
};
export const NOTE_KINDS = Object.keys(KIND_FACTORS);

/** One choice on the note wheel: a plain note value and a kind, like 1/4 and `dotted`. */
export type NoteChoice = { bottom: number; kind: string };

/** What the wheel reads out for each ring, and the word for each kind. */
export type NoteRingWords = { note: string; kind: string; kinds: Record<string, string> };

function choiceValue(choice: NoteChoice): Fraction {
  const factor = KIND_FACTORS[choice.kind] ?? makeFraction(1, 1);
  return multiplyFractions(makeFraction(1, choice.bottom), factor);
}

function isSameFraction(first: Fraction, second: Fraction): boolean {
  return first.top === second.top && first.bottom === second.bottom;
}

/** The wedges that make this note value, if the wheel has them, like 1/4 dotted for 3/8. */
export function findNoteChoice(noteValue: Fraction | undefined): NoteChoice | undefined {
  if (noteValue === undefined) return undefined;
  for (const bottom of NOTE_BOTTOMS) {
    const kind = NOTE_KINDS.find((candidate) => {
      return isSameFraction(choiceValue({ bottom, kind: candidate }), noteValue);
    });
    if (kind !== undefined) return { bottom, kind };
  }
  return undefined;
}

export function noteRings(choice: NoteChoice | undefined, words: NoteRingWords): WheelRing[] {
  const notes = NOTE_BOTTOMS.map((bottom) => ({
    key: String(bottom),
    word: `1/${String(bottom)}`,
  }));
  const kinds = NOTE_KINDS.map((kind) => ({ key: kind, word: words.kinds[kind] ?? kind }));
  return [
    {
      label: words.note,
      wedges: notes,
      picked: choice === undefined ? undefined : String(choice.bottom),
    },
    { label: words.kind, wedges: kinds, picked: choice?.kind },
  ];
}

/** The choice after picking a wedge, and its note value as text, like `3/8`. */
export function pickNotePart(choice: NoteChoice | undefined, ring: number, key: string) {
  const current = choice ?? { bottom: 4, kind: 'plain' };
  const picked =
    ring === NOTE_RING
      ? { bottom: Number(key), kind: current.kind }
      : { bottom: current.bottom, kind: key };
  return { choice: picked, text: fractionToText(choiceValue(picked)) };
}
