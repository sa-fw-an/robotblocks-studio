import { divideFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { ScoreMeter, WrittenNote } from './services';

// A compound meter, like 6/8, 12/8 or 6/4, beats in groups of three of its beat value, as rests
// count it (Gould, "Behind Bars").
const COMPOUND_GROUP = 3;
// Eighth notes and shorter are beamed; longer notes have no flag to join.
const QUARTER_BOTTOM = 4;

// Short beats, like the eighths of 7/8, join in twos; an odd meter ends in a three, but 5/8 is
// three and two.
function groupOfShortBeat(beat: number, beatsPerBar: number): number {
  if (beatsPerBar === 5) return beat < 3 ? 0 : 1;
  const two = Math.floor(beat / 2);
  return beatsPerBar % 2 === 0 ? two : Math.min(two, (beatsPerBar - 3) / 2);
}

/** Which beam group of its bar a place falls in, counted from 0: a beat, three beats of a compound meter, like a dotted quarter in 6/8, or the short beats that join. */
function groupAt(place: Fraction, { beatsPerBar, beatValue }: ScoreMeter): number {
  const beats = divideFractions(place, beatValue);
  const beat = Math.floor(beats.top / beats.bottom);
  const isCompound = beatsPerBar > COMPOUND_GROUP && beatsPerBar % COMPOUND_GROUP === 0;
  if (isCompound) return Math.floor(beat / COMPOUND_GROUP);
  const isShortBeat = beatValue.top === 1 && beatValue.bottom > QUARTER_BOTTOM;
  return isShortBeat ? groupOfShortBeat(beat, beatsPerBar) : beat;
}

function isBeamable(note: WrittenNote): boolean {
  return note.value.bottom > QUARTER_BOTTOM;
}

/** A written note and how far into its bar it starts, in whole notes. */
type PlacedNote = { note: WrittenNote; place: Fraction };

/** Whether a beam may go on from one note of a bar to the next: both are eighths or shorter, in one group of beats. A tuplet keeps its notes under one beam, even across a beat. */
export function canShareBeam(before: PlacedNote, next: PlacedNote, meter: ScoreMeter): boolean {
  if (!isBeamable(before.note) || !isBeamable(next.note)) return false;
  const tupletPlace = next.note.tuplet?.place;
  const isSameTuplet = tupletPlace === 'middle' || tupletPlace === 'last';
  return isSameTuplet || groupAt(before.place, meter) === groupAt(next.place, meter);
}
