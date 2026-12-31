import { divideFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { ScoreMeter } from '../score/services';
import type { PlannedNote } from './written-notes';

// A compound meter, like 6/8, 12/8 or 6/4, beats in groups of three of its beat value, as the
// score's rests count it (Gould, "Behind Bars").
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

function isBeamable(note: PlannedNote): boolean {
  return note.sounds.length > 0 && note.written.value.bottom > QUARTER_BOTTOM;
}

// A tuplet keeps its notes under one beam, even across a beat.
function isSameGroup(before: PlannedNote, note: PlannedNote): boolean {
  if (before.bar !== note.bar) return false;
  const place = note.written.tuplet?.place;
  const isSameTuplet = place === 'middle' || place === 'last';
  return isSameTuplet || groupAt(before.place, before.meter) === groupAt(note.place, note.meter);
}

/** The beamed groups of a staff: eighth notes and shorter side by side in one beat of their bar, or in the short beats that join, with no rest between. A note alone keeps its flags. */
export function findBeams(notes: readonly PlannedNote[]): PlannedNote[][] {
  const groups: PlannedNote[][] = [];
  let current: PlannedNote[] = [];
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    const isJoined = before !== undefined && current.at(-1) === before && isSameGroup(before, note);
    if (isBeamable(note) && isJoined) {
      current.push(note);
      return;
    }
    if (current.length > 1) groups.push(current);
    current = isBeamable(note) ? [note] : [];
  });
  if (current.length > 1) groups.push(current);
  return groups;
}

// On the middle line, or as far above as below, the stem goes down (Gould, "Behind Bars").
/** True when the stem of notes on these steps goes up: when their farthest note is below the middle line. */
export function isStemUp(steps: readonly number[], middle: number): boolean {
  const below = Math.max(0, ...steps.map((step) => middle - step));
  const above = Math.max(0, ...steps.map((step) => step - middle));
  return below > above;
}

/** Which way each note's stem points: a beamed group shares one direction, given by all its steps. */
export function stemDirections(
  notes: readonly PlannedNote[],
  beams: readonly PlannedNote[][],
  isUpFor: (steps: number[]) => boolean,
): Map<PlannedNote, boolean> {
  const directions = new Map<PlannedNote, boolean>();
  const beamed = new Set(beams.flat());
  const alone = notes.filter((note) => !beamed.has(note)).map((note) => [note]);
  for (const group of [...beams, ...alone]) {
    const isUp = isUpFor(group.flatMap((note) => note.sounds.map(({ step }) => step)));
    for (const note of group) directions.set(note, isUp);
  }
  return directions;
}
