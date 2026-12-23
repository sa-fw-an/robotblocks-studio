import { fractionToText } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MeterNumbers, ScorePitch } from '../score/services';
import { ACCIDENTAL_SIGNS } from './accidentals';
import type { LiveNote } from './live-score';
import { moveWords, numberText } from './move-words';
import { noteHead } from './note-heads';
import type { NoteHead } from './note-heads';
import type { TurtleMoved } from './read-messages';
import type { PlannedNote } from './written-notes';

/** What every note's spoken name needs: the plugin's words, and the name of the thread it belongs to; and the score service's rule for a time signature's numbers. */
export type Labels = {
  words: (key: string) => string;
  threadName: string;
  meterNumbers: MeterNumbers;
};

// The word for each plain note value, by its bottom: 4 is a quarter note.
const VALUE_WORDS: Record<number, string> = {
  1: 'whole',
  2: 'half',
  4: 'quarter',
  8: 'eighth',
  16: 'sixteenth',
  32: 'thirtySecond',
  64: 'sixtyFourth',
};
const DOT_WORDS = ['', 'dotted', 'doubleDotted'];
// A drum's short name, like `snare` for `drums.snare`.
const INSTRUMENT_PREFIX = /^[^.]+\./;

function fill(words: string, marks: Record<string, string>): string {
  return Object.entries(marks).reduce(
    (text, [mark, value]) => text.replace(`{${mark}}`, value),
    words,
  );
}

function fractionWords(value: Fraction, words: (key: string) => string): string {
  return fill(words('values.other'), { value: fractionToText(value) });
}

function headWords(head: NoteHead, value: Fraction, words: (key: string) => string): string {
  const valueWord = VALUE_WORDS[head.valueBottom];
  if (valueWord === undefined) return fractionWords(value, words);
  const plain = words(`values.${valueWord}`);
  const dots = DOT_WORDS[head.dots] ?? '';
  return dots === '' ? plain : fill(words(`values.${dots}`), { value: plain });
}

/** A note value in words, like "quarter note" or "dotted half note"; a value no head shows reads as its fraction. */
export function valueWords(note: LiveNote, words: (key: string) => string): string {
  const { top, bottom } = note.noteValue;
  const head = noteHead(note.noteValue);
  // One dot makes a head last 3/2 of its plain value, two dots 7/4.
  const headLength = (2 - 1 / 2 ** head.dots) / head.valueBottom;
  if (headLength !== top / bottom) return fractionWords(note.noteValue, words);
  return headWords(head, note.noteValue, words);
}

// A pickup is bar 0, which a reader says as "pickup", not as a bar number.
function noteTemplate(bar: number, words: (key: string) => string): string {
  return words(bar === 0 ? 'labels.pickupNote' : 'labels.note');
}

/** A written pitch's name, like "C♯ 4". */
export function writtenPitchName(pitch: ScorePitch): string {
  const sign = pitch.alter === 0 ? '' : (ACCIDENTAL_SIGNS[pitch.alter] ?? '');
  return `${pitch.step}${sign} ${String(pitch.octave)}`;
}

/** A written note head's spoken name, like "C♯ 4, quarter note, bar 2, turtle 1": what it sounds, its written value and its bar. */
export function writtenLabel(labels: Labels, sound: string, note: PlannedNote): string {
  const { value, dots } = note.written;
  return fill(noteTemplate(note.bar, labels.words), {
    sound,
    value: headWords({ valueBottom: value.bottom, dots }, value, labels.words),
    bar: String(note.bar),
    thread: labels.threadName,
  });
}

/** A pitch's spoken name, like "C 4, quarter note, bar 2, turtle 1". */
export function pitchLabel(labels: Labels, pitch: string, note: LiveNote): string {
  return fill(noteTemplate(note.bar, labels.words), {
    sound: pitch,
    value: valueWords(note, labels.words),
    bar: String(note.bar),
    thread: labels.threadName,
  });
}

/** A drum's short name for its tooltip, like `snare` for `drums.snare`. */
export function drumName(instrument: string): string {
  return instrument.replace(INSTRUMENT_PREFIX, '');
}

/** A move's spoken name, like "forward 100, 1.5 seconds, turtle 1". */
export function moveLabel(labels: Labels, move: TurtleMoved): string {
  return fill(labels.words('labels.move'), {
    move: moveWords(move, labels.words),
    seconds: numberText(move.at),
    thread: labels.threadName,
  });
}
