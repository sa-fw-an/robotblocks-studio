import type { ScoreKey } from '../score/services';
import type { Clef } from './staff-layout';

/** One sign of a key signature: the step it sits on and the sign, 1 for a sharp, -1 for a flat, 0 for a natural that cancels. */
export type KeySign = { step: number; alter: number };

// Where each sharp and each flat goes on a treble staff, in the order they are added (F♯ C♯ G♯…,
// B♭ E♭ A♭…). A bass staff has the same shape two octaves lower.
const TREBLE_SHARPS = [38, 35, 39, 36, 33, 37, 34];
const TREBLE_FLATS = [34, 37, 33, 36, 32, 35, 31];
const BASS_OFFSET = -14;

function clefOffsets(clef: Clef): number[] {
  if (clef === 'treble') return [0];
  if (clef === 'bass') return [BASS_OFFSET];
  if (clef === 'line') return [];
  return [0, BASS_OFFSET];
}

/** The signs of a key signature on a staff of this clef, in the order they are written. */
export function keySignatureSigns(key: ScoreKey, clef: Clef): KeySign[] {
  const alter = Math.sign(key.fifths);
  const places = (key.fifths > 0 ? TREBLE_SHARPS : TREBLE_FLATS).slice(0, Math.abs(key.fifths));
  return clefOffsets(clef).flatMap((offset) =>
    places.map((step) => ({ step: step + offset, alter })),
  );
}

// Old signs the new key drops are cancelled with naturals first (Gould, "Behind Bars").
/** The signs written for a key change: naturals for the old key's signs that go, then the new key's signs. */
export function keyChangeSigns(from: ScoreKey, to: ScoreKey, clef: Clef): KeySign[] {
  const kept = keySignatureSigns(to, clef);
  const dropped = keySignatureSigns(from, clef).filter(
    (old) => !kept.some((sign) => sign.step === old.step && sign.alter === old.alter),
  );
  return [...dropped.map((sign) => ({ step: sign.step, alter: 0 })), ...kept];
}
