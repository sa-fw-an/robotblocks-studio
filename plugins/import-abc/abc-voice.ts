import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type {
  BarRepeat,
  ImportedNote,
  ImportSongService,
  SongChange,
} from '../import-song/services';
import type { Meter } from './abc-fields';
import type { Signature } from './abc-key';
import type { AbcNote, AbcToken } from './abc-scan';

/** What the ABC reader uses of the `import-song` service. */
export type ReaderTools = Pick<ImportSongService, 'writtenPitch' | 'drumOnStaff' | 'playOrder'>;

/** One bar of a voice: its notes and changes, timed from the bar's start, how long it lasts, and its place in the repeats. */
export type AbcBar = {
  notes: ImportedNote[];
  changes: SongChange[];
  length: Fraction;
  repeat: BarRepeat;
};

/** A voice while its music is read: what holds now, its bars so far, and the bar being written. */
export type AbcVoice = {
  name: string;
  isDrums: boolean;
  signature: Signature;
  meter: Meter | 'none';
  unit: Fraction;
  bars: AbcBar[];
  bar: AbcBar;
  // Where the next note starts, from the bar's start.
  at: Fraction;
  // The accidentals written so far in this bar, by letter and octave, like `F4`.
  barAccidentals: Map<string, number>;
  // The pitches the last sound tied on, by letter and octave, with their accidentals.
  tiedAlters: Map<string, number>;
  tuplet: { factor: Fraction; notesLeft: number } | undefined;
  // How much longer or shorter `>` or `<` makes the next note.
  broken: Fraction | undefined;
  // The last note or rest, so a `>` after it can lengthen it.
  lastSound: { notes: ImportedNote[]; length: Fraction } | undefined;
  // The ending the bars now being written are in, like [1].
  endings: number[];
};

type SoundToken = Extract<AbcToken, { kind: 'sound' }>;
type TupletToken = Extract<AbcToken, { kind: 'tuplet' }>;

const NO_TIME = makeFraction(0, 1);

function isLater(first: Fraction, second: Fraction): boolean {
  return first.top * second.bottom > second.top * first.bottom;
}

/** A new, empty bar, in the voice's ending, that starts a repeat when `startsRepeat`. */
export function newBar(endings: number[], startsRepeat: boolean): AbcBar {
  return {
    notes: [],
    changes: [],
    length: NO_TIME,
    repeat: { startsRepeat, endsRepeat: 0, endings },
  };
}

// The written length in whole notes, then any tuplet and broken rhythm.
function soundLength(voice: AbcVoice, written: Fraction): Fraction {
  let length = multiplyFractions(written, voice.unit);
  if (voice.tuplet !== undefined) {
    length = multiplyFractions(length, voice.tuplet.factor);
    voice.tuplet.notesLeft -= 1;
    if (voice.tuplet.notesLeft <= 0) voice.tuplet = undefined;
  }
  if (voice.broken !== undefined) {
    length = multiplyFractions(length, voice.broken);
    voice.broken = undefined;
  }
  return length;
}

function moveOn(voice: AbcVoice, notes: ImportedNote[], length: Fraction): void {
  voice.at = addFractions(voice.at, length);
  if (isLater(voice.at, voice.bar.length)) voice.bar.length = voice.at;
  voice.lastSound = { notes, length };
}

// A written accidental holds to the bar line for that letter and octave; a tie carries a pitch
// on across the bar line; else the key signature gives it.
function alterOf(voice: AbcVoice, note: AbcNote, place: string): number {
  if (note.accidental !== undefined) {
    voice.barAccidentals.set(place, note.accidental);
    return note.accidental;
  }
  const signed = voice.signature.alters[note.letter] ?? 0;
  return voice.tiedAlters.get(place) ?? voice.barAccidentals.get(place) ?? signed;
}

// `alter` is the note's pitch after the bar's accidentals, a tie and the key signature.
function soundNote(
  voice: AbcVoice,
  note: AbcNote & { alter: number },
  length: Fraction,
  tools: ReaderTools,
): ImportedNote | undefined {
  const { alter } = note;
  const placed = { start: voice.at, length, isTiedToNext: note.isTied };
  if (voice.isDrums) {
    const key = tools.writtenPitch(note.letter, 0, note.octave)?.key ?? 0;
    return { ...placed, key, drum: tools.drumOnStaff(note.letter, note.octave, 'normal') };
  }
  const written = tools.writtenPitch(note.letter, alter, note.octave);
  return written === undefined ? undefined : { ...placed, ...written };
}

/** Writes a note or chord at the voice's place, with each pitch's accidental, and moves on. */
export function playSound(voice: AbcVoice, token: SoundToken, tools: ReaderTools): void {
  const length = soundLength(voice, token.notes[0]?.length ?? makeFraction(1, 1));
  const notes: ImportedNote[] = [];
  const tied = new Map<string, number>();
  for (const note of token.notes) {
    const place = note.letter + String(note.octave);
    const alter = alterOf(voice, note, place);
    const imported = soundNote(voice, { ...note, alter }, length, tools);
    if (imported !== undefined) notes.push(imported);
    if (note.isTied) tied.set(place, alter);
  }
  voice.tiedAlters = tied;
  voice.bar.notes.push(...notes);
  moveOn(voice, notes, length);
}

/** A rest of this many unit notes. */
export function playRest(voice: AbcVoice, written: Fraction): void {
  voice.tiedAlters = new Map();
  moveOn(voice, [], soundLength(voice, written));
}

/** `Z4`: a rest of 4 whole bars of the meter, or of whole notes in free time. */
export function playBarRest(voice: AbcVoice, bars: number): void {
  const meter = voice.meter;
  const barLength = meter === 'none' ? makeFraction(1, 1) : makeFraction(meter.beats, meter.bottom);
  voice.tiedAlters = new Map();
  moveOn(voice, [], multiplyFractions(barLength, makeFraction(bars, 1)));
}

// ABC's rule for `(p` alone: 2 in the time of 3, 3 in 2, 4 in 3, 6 in 2, 8 in 3, and any other
// number in the time of 3 in a compound meter (6/8, 9/8, 12/8), else of 2.
function normalNotes(actual: number, meter: Meter | 'none'): number {
  const known: Record<number, number> = { 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 };
  const isCompound = meter !== 'none' && meter.beats % 3 === 0 && meter.beats > 3;
  return known[actual] ?? (isCompound ? 3 : 2);
}

/** `(p:q:r`: the next r notes (p when left out) play p in the time of q. */
export function startTuplet(voice: AbcVoice, { actual, normal, noteCount }: TupletToken): void {
  if (actual < 2) return;
  const inTimeOf = normal > 0 ? normal : normalNotes(actual, voice.meter);
  const notesLeft = noteCount > 0 ? noteCount : actual;
  voice.tuplet = { factor: makeFraction(inTimeOf, actual), notesLeft };
}

/** `>` or `<`: the last sound's length changes by `before`, and the next one's will by `after`. */
export function playBroken(voice: AbcVoice, before: Fraction, after: Fraction): void {
  const last = voice.lastSound;
  voice.broken = after;
  if (last === undefined) return;
  const length = multiplyFractions(last.length, before);
  for (const note of last.notes) note.length = length;
  voice.at = subtractFractions(voice.at, last.length);
  moveOn(voice, last.notes, length);
}

/** `&`: the music after it starts again from the start of the bar, as another voice. */
export function startOverlay(voice: AbcVoice): void {
  voice.at = NO_TIME;
  voice.lastSound = undefined;
}
