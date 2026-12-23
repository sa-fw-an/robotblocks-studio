import { makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type {
  HairpinKind,
  NoteMarks,
  ScoreChange,
  ScoreKey,
  ScoreMeasure,
  ScorePitch,
  WrittenNote,
} from '../score/services';

// Every length is written as a multiple of this unit, the `L:` field (L:1/16).
export const UNIT_BOTTOM = 16;
const SHARP_ORDER = 'FCGDAEB';
const FIFTHS_PER_LETTER = 7;
// ABC writes octave 5 and up in small letters, octave 4 and down in capitals.
const FIRST_SMALL_OCTAVE = 5;
const ALTER_SIGNS: Record<number, string> = { [-2]: '__', [-1]: '_', 0: '=', 1: '^', 2: '^^' };
const DOTTED_LENGTH = makeFraction(3, 2);

// How many semitones the key signature moves each letter.
function keyAlter(key: ScoreKey, step: string): number {
  const index = SHARP_ORDER.indexOf(step);
  return Math.floor((key.fifths - index + FIFTHS_PER_LETTER - 1) / FIFTHS_PER_LETTER);
}

function letterAndOctave(step: string, octave: number): string {
  if (octave >= FIRST_SMALL_OCTAVE)
    return step.toLowerCase() + "'".repeat(octave - FIRST_SMALL_OCTAVE);
  return step + ','.repeat(FIRST_SMALL_OCTAVE - 1 - octave);
}

/** The accidentals already written in this bar, by letter and octave, as ABC carries them to the bar line. */
type BarAccidentals = Map<string, number>;

function pitchText(pitch: ScorePitch, key: ScoreKey, written: BarAccidentals): string {
  const place = pitch.step + String(pitch.octave);
  const inForce = written.get(place) ?? keyAlter(key, pitch.step);
  const sign = inForce === pitch.alter ? '' : (ALTER_SIGNS[pitch.alter] ?? '');
  written.set(place, pitch.alter);
  return sign + letterAndOctave(pitch.step, pitch.octave);
}

/** A note head's length in units: `2` is two units, `/2` half of one, `3/2` one and a half. */
function lengthText(note: WrittenNote): string {
  const dotted = note.dots === 0 ? note.value : multiplyFractions(note.value, DOTTED_LENGTH);
  const units = multiplyFractions(dotted, makeFraction(UNIT_BOTTOM, 1));
  if (units.bottom === 1) return units.top === 1 ? '' : String(units.top);
  return units.top === 1
    ? `/${String(units.bottom)}`
    : `${String(units.top)}/${String(units.bottom)}`;
}

function isTiedPitch(note: WrittenNote, place: number): boolean {
  return note.tiedPitches?.includes(place) === true;
}

// A pitch of a chord tied on its own carries its - inside the brackets, right after it: [C-E]2.
function soundText(note: WrittenNote, place: PartPlace, written: BarAccidentals): string {
  const sounds = [
    ...note.pitches.map((pitch) => {
      const octave = pitch.octave + place.octavesWrittenAbove;
      return pitchText({ ...pitch, octave }, place.key, written);
    }),
    ...note.drums.map((drum) => letterAndOctave(drum.step, drum.octave)),
  ];
  if (sounds.length === 0) return 'z';
  if (sounds.length === 1) return sounds[0] ?? 'z';
  const marked = sounds.map((sound, place) => (isTiedPitch(note, place) ? `${sound}-` : sound));
  return `[${marked.join('')}]`;
}

// A single note's tie goes after its length, as a whole chord's does: B2-.
function isTiedAfter(note: WrittenNote): boolean {
  const isSingle = note.pitches.length + note.drums.length === 1;
  return note.isTiedToNext || (isSingle && isTiedPitch(note, 0));
}

// A tuplet opens with `(3:2:3`: 3 notes in the time of 2, for the next 3 notes.
function tupletOpening(note: WrittenNote, notes: readonly WrittenNote[], index: number): string {
  const tuplet = note.tuplet;
  if (tuplet === undefined || (tuplet.place !== 'first' && tuplet.place !== 'only')) return '';
  const rest = notes.slice(index);
  const lastIndex = rest.findIndex(
    (later) => later.tuplet?.place === 'last' || later.tuplet?.place === 'only',
  );
  return `(${String(tuplet.actual)}:${String(tuplet.normal)}:${String(lastIndex + 1)}`;
}

/** Where a part has got to: the key in force, which a key change moves on, how its changes are written, on a percussion line the sound last named, and how many octaves above its sound its clef writes each pitch. */
export type PartPlace = {
  key: ScoreKey;
  changeFields: (change: ScoreChange) => string;
  isPercussionLine: boolean;
  shownName: string;
  octavesWrittenAbove: number;
};

// % starts a comment and \ an accented letter. Their full-width twins are safe even where a program skips ABC's escapes.
/** Text made safe for an ABC field or annotation. */
export function abcText(text: string): string {
  return text
    .replace(/%/g, '％')
    .replace(/\\/g, '＼')
    .replace(/"/g, "'")
    .replace(/[\r\n]+/g, ' ');
}

// A percussion line names its sound above the note where the sound changes.
function lineName(note: WrittenNote, place: PartPlace): string {
  const names = note.drums.map((drum) => drum.name).join(' + ');
  if (!place.isPercussionLine || names === '' || names === place.shownName) return '';
  place.shownName = names;
  return `"^${abcText(names)}"`;
}

const HAIRPIN_SIGNS: Record<HairpinKind, string> = { crescendo: '<', decrescendo: '>' };

// Decorations go before the note: a hairpin's start, a slur's (, the dynamic, !accent! and . for staccato.
function marksBefore(marks: NoteMarks | undefined): string {
  if (marks === undefined) return '';
  const hairpin = marks.hairpinStart === undefined ? '' : `!${HAIRPIN_SIGNS[marks.hairpinStart]}(!`;
  return [
    hairpin,
    marks.slur === 'start' ? '(' : '',
    marks.dynamic === undefined ? '' : `!${marks.dynamic}!`,
    marks.isAccented === true ? '!accent!' : '',
    marks.isStaccato === true ? '.' : '',
  ].join('');
}

// A slur's ) and a hairpin's end come straight after the note they end on.
function marksAfter(marks: NoteMarks | undefined): string {
  if (marks === undefined) return '';
  const hairpin = marks.hairpinEnd === undefined ? '' : `!${HAIRPIN_SIGNS[marks.hairpinEnd]})!`;
  return (marks.slur === 'end' ? ')' : '') + hairpin;
}

function noteText(note: WrittenNote, place: PartPlace, written: BarAccidentals): string {
  // ABC's Z is a rest of one whole bar, in any meter.
  if (note.isWholeBarRest === true) return 'Z';
  const tie = isTiedAfter(note) ? '-' : '';
  const sound = soundText(note, place, written) + lengthText(note) + tie;
  return lineName(note, place) + marksBefore(note.marks) + sound + marksAfter(note.marks);
}

// A key change wipes the bar's accidentals too, so the new key's signs are written where needed.
function changeText(note: WrittenNote, place: PartPlace, written: BarAccidentals): string {
  if (note.change === undefined) return '';
  if (note.change.key !== undefined) {
    place.key = note.change.key;
    written.clear();
  }
  return place.changeFields(note.change);
}

/** Writes one bar of a part in ABC, with accidentals only where the key and the bar don't already give them. */
export function measureText(measure: ScoreMeasure, place: PartPlace): string {
  const written: BarAccidentals = new Map();
  return measure.notes
    .map((note, index, notes) => {
      const change = changeText(note, place, written);
      return change + tupletOpening(note, notes, index) + noteText(note, place, written);
    })
    .join(' ');
}
