import {
  addFractions,
  compareFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { restHeadsFor } from './note-heads';
import type { NoteHead } from './note-heads';
import type { ScoreMeter } from './services';

// A compound meter, like 6/8, 9/8 or 12/8, has beats of three of its notes: a dotted beat.
const NOTES_PER_COMPOUND_BEAT = 3;
// 12/8 has four beats; its halves may be one dotted half rest (Gould, "Behind Bars").
const BEATS_IN_HALVED_BAR = 4;

function isCompound(meter: ScoreMeter): boolean {
  const { beatsPerBar } = meter;
  return beatsPerBar > NOTES_PER_COMPOUND_BEAT && beatsPerBar % NOTES_PER_COMPOUND_BEAT === 0;
}

function dottedRest(length: Fraction): NoteHead {
  return { value: multiplyFractions(length, makeFraction(2, 3)), dots: 1, length };
}

function isWholeNumber(fraction: Fraction): boolean {
  return fraction.bottom === 1;
}

// A whole beat of rest is one dotted rest; two whole beats on a half of a 12/8 bar are one longer dotted rest.
function wholeBeatsRest(place: Fraction, left: Fraction, beat: Fraction, meter: ScoreMeter) {
  const twoBeats = multiplyFractions(beat, makeFraction(2, 1));
  const isOnHalf = isWholeNumber(divideFractions(place, twoBeats));
  const canJoin = meter.beatsPerBar / NOTES_PER_COMPOUND_BEAT === BEATS_IN_HALVED_BAR;
  return canJoin && isOnHalf && compareFractions(left, twoBeats) >= 0
    ? dottedRest(twoBeats)
    : dottedRest(beat);
}

// In a compound meter each dotted beat shows: whole beats are dotted rests, and the rest of a beat
// is split inside that beat, so its last two notes are two rests, never one (Gould, "Behind Bars").
function compoundRestHeads(start: Fraction, length: Fraction, meter: ScoreMeter): NoteHead[] {
  const beat = multiplyFractions(meter.beatValue, makeFraction(NOTES_PER_COMPOUND_BEAT, 1));
  const heads: NoteHead[] = [];
  let place = start;
  let left = length;
  while (left.top > 0) {
    const beatsBefore = divideFractions(place, beat);
    const beatStart = multiplyFractions(
      makeFraction(Math.floor(beatsBefore.top / beatsBefore.bottom), 1),
      beat,
    );
    const intoBeat = subtractFractions(place, beatStart);
    const inBeat = subtractFractions(beat, intoBeat);
    const found =
      intoBeat.top === 0 && compareFractions(left, beat) >= 0
        ? [wholeBeatsRest(place, left, beat, meter)]
        : restHeadsFor(intoBeat, compareFractions(left, inBeat) < 0 ? left : inBeat);
    for (const head of found) {
      heads.push(head);
      place = addFractions(place, head.length);
      left = subtractFractions(left, head.length);
    }
  }
  return heads;
}

/** Splits a rest that starts `start` into its bar into rests that show the beats of the meter: plain rests in a simple meter, dotted beats in a compound one. */
export function restHeadsIn(start: Fraction, length: Fraction, meter: ScoreMeter): NoteHead[] {
  return isCompound(meter) ? compoundRestHeads(start, length, meter) : restHeadsFor(start, length);
}
