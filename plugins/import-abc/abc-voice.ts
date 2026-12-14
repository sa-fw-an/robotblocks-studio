import {
  addFractions,
  compareFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type {
  BarRepeat,
  Hairpin,
  ImportedNote,
  ImportSongService,
  SongChange,
} from '../import-song/services';
import type { Meter } from './abc-fields';
import type { Signature } from './abc-key';
import type { VoiceMidi } from './abc-midi';
import type { AbcNote, AbcToken } from './abc-tokens';

/** What the ABC reader uses of the `import-song` service. */
export type ReaderTools = Pick<
  ImportSongService,
  | 'writtenPitch'
  | 'drumOnStaff'
  | 'drumOf'
  | 'instrumentOf'
  | 'playOrder'
  | 'graceLengths'
  | 'volumeOf'
>;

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
  isOneLineStaff: boolean;
  // An octave clef like `treble-8` sounds each written note this many octaves away.
  octaveShift: number;
  midi: VoiceMidi;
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
  // The last note or rest, with its grace notes, so a `>` after it can lengthen it.
  lastSound: { start: Fraction; notes: ImportedNote[]; length: Fraction } | undefined;
  // Grace notes waiting for the note they lead to.
  graces: GraceToken | undefined;
  // The ending the bars now being written are in, like [1].
  endings: number[];
  // The volume of the last dynamics mark, which every note after it plays at.
  volume: number | undefined;
  // The hairpin the voice's notes are under, from its start to its stop.
  hairpin: Hairpin | undefined;
  // A `.` or an accent was written, so the next note or chord is staccato or accented.
  isStaccato: boolean;
  isAccented: boolean;
};

type SoundToken = Extract<AbcToken, { kind: 'sound' }>;
type TupletToken = Extract<AbcToken, { kind: 'tuplet' }>;
type GraceToken = Extract<AbcToken, { kind: 'grace' }>;
/** Where a note starts, from the bar's start, and how long it lasts. */
type Placed = { start: Fraction; length: Fraction };
type Graces = { notes: ImportedNote[]; end: Fraction };

const NO_TIME = makeFraction(0, 1);

/** A new, empty bar, in the voice's ending, that starts a repeat when `startsRepeat`. */
export function newBar(endings: number[], startsRepeat: boolean): AbcBar {
  return {
    notes: [],
    changes: [],
    length: NO_TIME,
    repeat: { startsRepeat, endsRepeat: 0, endings, isRepeatedAfterJump: false, jumps: [] },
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
  voice.lastSound = { start: voice.at, notes, length };
  voice.at = addFractions(voice.at, length);
  if (compareFractions(voice.at, voice.bar.length) > 0) voice.bar.length = voice.at;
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

// `alter` is the note's pitch after the bar's accidentals, a tie and the key signature. On MIDI's
// drum channel each pitch is a General MIDI drum key, as abc2midi plays it; else a drum is its staff place.
function soundNote(
  voice: AbcVoice,
  note: AbcNote & { alter: number },
  { start, length }: Placed,
  tools: ReaderTools,
): ImportedNote | undefined {
  const { alter } = note;
  const placed = {
    start,
    length,
    isTiedToNext: note.isTied,
    volume: voice.volume,
    hairpin: voice.hairpin,
  };
  if (voice.midi.isDrumChannel) {
    const key = tools.writtenPitch(note.letter, alter, note.octave)?.key ?? 0;
    return { ...placed, key, drum: tools.drumOf(key) };
  }
  if (voice.isDrums) {
    const key = tools.writtenPitch(note.letter, 0, note.octave)?.key ?? 0;
    // ABC writes no note heads, so the head is left empty and the first sound at the place is read.
    const drum = tools.drumOnStaff(note.letter, note.octave, '', voice.isOneLineStaff);
    return { ...placed, key, drum };
  }
  const written = tools.writtenPitch(note.letter, alter, note.octave + voice.octaveShift);
  return written === undefined ? undefined : { ...placed, ...written };
}

// Grace notes take their time from the start of the note they lead to, as `graceLengths` says.
// Gives them, and where they end, which is where the note now starts.
function playGraces(voice: AbcVoice, mainLength: Fraction, tools: ReaderTools): Graces {
  const graces = voice.graces;
  voice.graces = undefined;
  if (graces === undefined) return { notes: [], end: voice.at };
  const written = graces.notes.map(() => undefined);
  const lengths = tools.graceLengths(mainLength, { isSlashed: graces.isSlashed, written });
  const notes: ImportedNote[] = [];
  let start = voice.at;
  graces.notes.forEach((note, index) => {
    const length = lengths[index] ?? NO_TIME;
    const alter = alterOf(voice, note, note.letter + String(note.octave));
    const imported = soundNote(voice, { ...note, alter, isTied: false }, { start, length }, tools);
    if (imported !== undefined) notes.push(imported);
    start = addFractions(start, length);
  });
  return { notes, end: start };
}

/** Writes a note or chord at the voice's place, after its grace notes, with each pitch's accidental, and moves on. */
export function playSound(voice: AbcVoice, token: SoundToken, tools: ReaderTools): void {
  const length = soundLength(voice, token.notes[0]?.length ?? makeFraction(1, 1));
  const graces = playGraces(voice, length, tools);
  const { end } = graces;
  const placed = { start: end, length: subtractFractions(addFractions(voice.at, length), end) };
  const notes: ImportedNote[] = [];
  const tied = new Map<string, number>();
  for (const note of token.notes) {
    const place = note.letter + String(note.octave);
    const alter = alterOf(voice, note, place);
    const imported = soundNote(voice, { ...note, alter }, placed, tools);
    const { isStaccato, isAccented } = voice;
    if (imported !== undefined) notes.push({ ...imported, isStaccato, isAccented });
    if (note.isTied) tied.set(place, alter);
  }
  voice.tiedAlters = tied;
  clearNoteMarks(voice);
  voice.bar.notes.push(...graces.notes, ...notes);
  moveOn(voice, [...graces.notes, ...notes], length);
}

/** `{g}`: grace notes, played before the next note, in its time. Before a rest they are left out. */
export function playGrace(voice: AbcVoice, token: GraceToken): void {
  voice.graces = token;
}

// A staccato or accent is for the next note or chord only, so a rest after it ends it too.
function clearNoteMarks(voice: AbcVoice): void {
  voice.isStaccato = false;
  voice.isAccented = false;
}

/** A rest of this many unit notes. */
export function playRest(voice: AbcVoice, written: Fraction): void {
  voice.tiedAlters = new Map();
  clearNoteMarks(voice);
  voice.graces = undefined;
  moveOn(voice, [], soundLength(voice, written));
}

/** `Z4`: a rest of 4 whole bars of the meter, or of whole notes in free time. */
export function playBarRest(voice: AbcVoice, bars: number): void {
  const meter = voice.meter;
  const barLength = meter === 'none' ? makeFraction(1, 1) : makeFraction(meter.beats, meter.bottom);
  voice.tiedAlters = new Map();
  clearNoteMarks(voice);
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

/** `>` or `<`: the last sound's length changes by `before`, and the next one's will by `after`. Its
 * grace notes change with it, so they stay inside its time. */
export function playBroken(voice: AbcVoice, before: Fraction, after: Fraction): void {
  const last = voice.lastSound;
  voice.broken = after;
  if (last === undefined) return;
  for (const note of last.notes) {
    const fromStart = subtractFractions(note.start, last.start);
    note.start = addFractions(last.start, multiplyFractions(fromStart, before));
    note.length = multiplyFractions(note.length, before);
  }
  voice.at = last.start;
  moveOn(voice, last.notes, multiplyFractions(last.length, before));
}

/** `&`: the music after it starts again from the start of the bar, as another voice. */
export function startOverlay(voice: AbcVoice): void {
  voice.at = NO_TIME;
  voice.lastSound = undefined;
}
