import { isList, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { Fraction, PlainObject, PlainValue, SentMessage } from '@rbs/plugin-api';
import type { ReceivedNotePlayed } from '../music/services';
import type { ScoreMeter } from '../score/services';

/** One pitch of a played note, as music named it, like `fa♯ 4`, the block that gave it, how high it really sounds in hertz,
 * when music said, whether a tie held it on from the note before instead of striking it again, and its block's shift. */
type LivePitch = {
  text: string;
  block: string;
  hz?: number;
  isHeld: boolean;
  shift: Shift;
  // Inside a tie, its block in every note the tie joins to it: notes held on from, then notes joined; else empty.
  tiedBlocks: string[];
};

/** The semitones the blocks around a block, like transpose, raise the pitch it writes; null when not one even shift, like invert. */
type Shift = number | null;

/** One drum of a played note, by its instrument's full name, like `drums.snare`, and the block that gave it. */
type LiveDrum = { instrument: string; block: string };

/** A `music.notePlayed` message: when it sounds in seconds of run time, where it sits in the music in whole notes, and the instrument its pitches play on (empty when it doesn't say). */
export type NotePlayed = {
  thread: number;
  instrument: string;
  start: number;
  length: number;
  wholeNotesPlayed: Fraction;
  noteValue: Fraction;
  block: string;
  pitches: LivePitch[];
  drums: LiveDrum[];
  // The shift at the note block, which a note added just after it gets too.
  shift: Shift;
};

/** The turtle moves the turtle clef draws, as `turtle.moved` names them. */
type MoveKind = 'forward' | 'back' | 'left' | 'right' | 'arc' | 'setHeading' | 'setXY' | 'bezier';

const MOVE_KINDS: readonly MoveKind[] = [
  'forward',
  'back',
  'left',
  'right',
  'arc',
  'setHeading',
  'setXY',
  'bezier',
];

/** Where a turtle stands, in stage units, and the way it faces, in degrees clockwise from up. */
export type Pose = { x: number; y: number; heading: number };

/** A `turtle.moved` message: the move, its block, the run time it happened at, the numbers the block used, the poses before and after it, and whether its pen drew. */
export type TurtleMoved = {
  thread: number;
  at: number;
  block: string;
  kind: MoveKind;
  amount?: number;
  angle?: number;
  radius?: number;
  heading?: number;
  x?: number;
  y?: number;
  from?: Pose;
  to?: Pose;
  isPenDown: boolean;
};

// A message whose type lists its fields, like `ReceivedNotePlayed`, is only read by those names.
type MessageFields = { [field: string]: PlainValue | undefined };

// Messages come from other plugins and the engine, so each field is checked before it is used.
function textIn<Data extends MessageFields>(data: Data, field: keyof Data): string {
  const value = data[field];
  return typeof value === 'string' ? value : '';
}

function numberIn<Data extends MessageFields>(data: Data, field: keyof Data): number | undefined {
  const value = data[field];
  return typeof value === 'number' ? value : undefined;
}

function textListIn(data: ReceivedNotePlayed, field: keyof ReceivedNotePlayed): string[] {
  const value = data[field];
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
}

function numberListIn(data: ReceivedNotePlayed, field: keyof ReceivedNotePlayed): number[] {
  const value = data[field];
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'number');
}

// Music sends a shift only when it is not 0 (plugins/music/README.md), so a missing one is 0.
function shiftIn(value: PlainValue | undefined): Shift {
  if (value === null || typeof value === 'number') return value;
  return 0;
}

function blockListIn(
  data: ReceivedNotePlayed,
  field: keyof ReceivedNotePlayed,
  index: number,
): string[] {
  const lists = data[field];
  const blocks = isList(lists) ? lists[index] : undefined;
  return isList(blocks) ? blocks.filter((block) => typeof block === 'string') : [];
}

function tiedBlocksIn(data: ReceivedNotePlayed, index: number): string[] {
  return [
    ...blockListIn(data, 'heldFromBlocks', index),
    ...blockListIn(data, 'tiedPitchBlocks', index),
  ];
}

function poseIn(data: PlainObject, field: string): Pose | undefined {
  const value = data[field];
  if (!isPlainObject(value)) return undefined;
  const { x, y, heading } = value;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof heading !== 'number') {
    return undefined;
  }
  return { x, y, heading };
}

function fractionIn<Data extends MessageFields>(
  data: Data,
  field: keyof Data,
): Fraction | undefined {
  const text = data[field];
  return typeof text === 'string' ? readFraction(text) : undefined;
}

// Each pitch pairs with the block and hertz at its place in `pitchBlocks` and `hz`, and each drum in `drumBlocks`.
// A pitch is held when its hertz is in `heldHz`; its shift and tied blocks are at its place in the lists they name.
function readPitches(data: ReceivedNotePlayed, noteBlock: string): LivePitch[] {
  const blocks = textListIn(data, 'pitchBlocks');
  const hertz = numberListIn(data, 'hz');
  const heldHertz = numberListIn(data, 'heldHz');
  const shifts = isList(data.pitchShifts) ? data.pitchShifts : [];
  return textListIn(data, 'pitches').map((text, index) => {
    const hz = hertz[index];
    const isHeld = hz !== undefined && heldHertz.includes(hz);
    const block = blocks[index] ?? noteBlock;
    const tiedBlocks = tiedBlocksIn(data, index);
    return { text, block, hz, isHeld, shift: shiftIn(shifts[index]), tiedBlocks };
  });
}

function readDrums(data: ReceivedNotePlayed, noteBlock: string): LiveDrum[] {
  const blocks = textListIn(data, 'drumBlocks');
  return textListIn(data, 'drums').map((instrument, index) => ({
    instrument,
    block: blocks[index] ?? noteBlock,
  }));
}

/** Reads a `music.notePlayed` message's data; undefined when a field it needs is missing. */
export function readNotePlayed(message: PlainValue): NotePlayed | undefined {
  if (!isPlainObject(message)) return undefined;
  const data: ReceivedNotePlayed = message;
  const thread = numberIn(data, 'thread');
  const start = numberIn(data, 'start');
  const length = numberIn(data, 'length');
  const wholeNotesPlayed = fractionIn(data, 'wholeNotesPlayed');
  const noteValue = fractionIn(data, 'noteValue');
  if (thread === undefined || start === undefined || length === undefined) return undefined;
  if (wholeNotesPlayed === undefined || noteValue === undefined) return undefined;
  const block = textIn(data, 'block');
  const pitches = readPitches(data, block);
  const drums = readDrums(data, block);
  const instrument = textIn(data, 'instrument');
  const shift = shiftIn(data.noteShift);
  return {
    thread,
    instrument,
    start,
    length,
    wholeNotesPlayed,
    noteValue,
    block,
    pitches,
    drums,
    shift,
  };
}

/** Reads a `turtle.moved` message, placed at its run time; undefined when a field it needs is missing. */
export function readTurtleMoved(message: SentMessage): TurtleMoved | undefined {
  const { data, runTime } = message;
  if (!isPlainObject(data) || runTime === undefined) return undefined;
  const thread = numberIn(data, 'thread');
  const kind = MOVE_KINDS.find((moveKind) => moveKind === data.kind);
  if (thread === undefined || kind === undefined) return undefined;
  return {
    thread,
    at: runTime,
    block: textIn(data, 'block'),
    kind,
    amount: numberIn(data, 'amount'),
    angle: numberIn(data, 'angle'),
    radius: numberIn(data, 'radius'),
    heading: numberIn(data, 'heading'),
    x: numberIn(data, 'x'),
    y: numberIn(data, 'y'),
    from: poseIn(data, 'from'),
    to: poseIn(data, 'to'),
    isPenDown: data.isPenDown !== false,
  };
}

/** A `music.meterChanged` message: its thread and the meter. */
type MeterChanged = { thread: number; meter: ScoreMeter };

/** Reads a `music.meterChanged` message; undefined when a field it needs is missing. */
export function readMeterChanged(data: PlainValue): MeterChanged | undefined {
  if (!isPlainObject(data)) return undefined;
  const thread = numberIn(data, 'thread');
  const beatsPerBar = numberIn(data, 'beatsPerBar');
  const beatValue = fractionIn(data, 'beatValue');
  if (thread === undefined || beatsPerBar === undefined || beatValue === undefined) {
    return undefined;
  }
  return { thread, meter: { beatsPerBar, beatValue } };
}

/** Reads a `music.keyChanged` message as its thread and key, by music's names, like `Bb` and `major`. */
export function readKeyChanged(
  data: PlainValue,
): { thread: number; key: { tonic: string; mode: string } } | undefined {
  if (!isPlainObject(data)) return undefined;
  const thread = numberIn(data, 'thread');
  const { key, mode } = data;
  if (thread === undefined || typeof key !== 'string' || typeof mode !== 'string') return undefined;
  return { thread, key: { tonic: key, mode } };
}

/** Reads a `music.tempoChanged` message as its thread and tempo, in quarter notes a minute. */
export function readTempoChanged(data: PlainValue): { thread: number; tempo: number } | undefined {
  if (!isPlainObject(data)) return undefined;
  const thread = numberIn(data, 'thread');
  const tempo = numberIn(data, 'bpm');
  return thread === undefined || tempo === undefined ? undefined : { thread, tempo };
}

/** Reads a `logic.passStarted` message: the thread, the loop block, and which pass begins, counting from 1. */
export function readPassStarted(
  data: PlainValue,
): { thread: number; loop: string; pass: number } | undefined {
  if (!isPlainObject(data)) return undefined;
  const thread = numberIn(data, 'thread');
  const pass = numberIn(data, 'pass');
  const loop = textIn(data, 'block');
  if (thread === undefined || pass === undefined || loop === '') return undefined;
  return { thread, loop, pass };
}

/** Reads a `logic.loopEnded` message: the thread and the loop block that finished. */
export function readLoopEnded(data: PlainValue): { thread: number; loop: string } | undefined {
  if (!isPlainObject(data)) return undefined;
  const thread = numberIn(data, 'thread');
  const loop = textIn(data, 'block');
  return thread === undefined || loop === '' ? undefined : { thread, loop };
}

/** The name of the Start block a `run.threadStarted` message's thread runs; empty when it has none. */
export function readThreadName(data: PlainValue): string {
  return isPlainObject(data) ? textIn(data, 'name') : '';
}

/** The top block of the stack a `run.threadStarted` message's thread runs; empty when it doesn't say. */
export function readThreadStack(data: PlainValue): string {
  return isPlainObject(data) ? textIn(data, 'stack') : '';
}
