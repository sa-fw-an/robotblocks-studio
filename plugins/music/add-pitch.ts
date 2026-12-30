import type { BlockId } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { MeasuredPitch, MusicThreadMemory, NoteBeingBuilt, PitchChange } from './memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { pitchToText } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { customStepsPerOctave, pitchNumberOf, semitoneOfNumber } from './pitch-numbers';
import { pitchShiftOf } from './pitch-shift';
import {
  alterPitch,
  chordPitch,
  intervalPitch,
  invertPitch,
  stepPitch,
  transposePitch,
  withAccidental,
} from './pitch-moves';
import { HERTZ_SYMBOL } from './pitch-value';
import { OCTAVE_RATIO, SEMITONES_PER_OCTAVE } from './scales';
import { nearestPitch, tunedHertz } from './tuned-hertz';
import type { Player } from './player';
import { tuningOf } from './thread-state';

// The lowest piano key. A named pitch below it plays in octave 1, where people can hear it.
const LOWEST_PITCH: PitchValue = { name: 'A', octave: 0 };
const LOWEST_FULL_OCTAVE = 1;
const HIGHEST_OCTAVE = 10;

// A pitch moved by a ratio is named by its nearest pitch, spelled with flats, and its cents: E 5 +2¢.
const CENTS_SYMBOL = '¢';
const SMALLEST_CENTS = 0.5;
const CENTS_DECIMALS = 10;

function centsText(hz: number, tuning: Tuning): string {
  const { pitch, cents } = nearestPitch(hz, tuning);
  const name = pitchToText(pitch);
  if (Math.abs(cents) < SMALLEST_CENTS) return name;
  const rounded = Math.round(cents * CENTS_DECIMALS) / CENTS_DECIMALS;
  return `${name} ${rounded > 0 ? '+' : ''}${String(rounded)}${CENTS_SYMBOL}`;
}

function hertzText(hz: number): string {
  return `${String(hz)} ${HERTZ_SYMBOL}`;
}

// Where a pitch goes: the note being built, with its thread's memory and tuning, and the block that adds it.
type PitchTarget = {
  thread: MusicThreadMemory;
  note: NoteBeingBuilt;
  tuning: Tuning;
  block: BlockId;
  // What the hertz are multiplied by: the thread's ratio, and part of a semitone from `transpose`.
  ratio: number;
};

// Inside the drums plugin's `set-drum`, every pitch plays that drum instead.
// Inside `harmonic`, the pitch plays as that harmonic instead, so its name becomes hertz.
function addSound(target: PitchTarget, hz: number, text: string) {
  const { thread, note, block } = target;
  const shift = pitchShiftOf(thread);
  if (thread.drumForPitches !== null) {
    note.drums.push({ drum: thread.drumForPitches, block });
    return;
  }
  if (thread.harmonic === 0) {
    note.pitches.push({ hz, text, block, shift });
    return;
  }
  const harmonicHz = hz * (thread.harmonic + 1);
  note.pitches.push({ hz: harmonicHz, text: hertzText(harmonicHz), block, shift });
}

// Inside `neighbour`, each pitch also has the pitch a few scale steps (or semitones) away, for the note's middle part.
function addNeighbour(target: PitchTarget, pitch: PitchValue) {
  const { thread, tuning, ratio } = target;
  if (thread.neighbour === null || thread.drumForPitches !== null) return;
  const { move, steps } = thread.neighbour;
  const neighbour =
    move === 'scalar' ? stepPitch(pitch, steps, tuning) : transposePitch(pitch, steps, tuning);
  if (semitoneOf(neighbour, tuning) === undefined) return;
  const hz = tunedHertz(neighbour, tuning) * ratio;
  target.note.neighbours.push({
    hz,
    text: ratio === 1 ? pitchToText(neighbour) : centsText(hz, tuning),
    block: target.block,
    shift: pitchShiftOf(thread),
  });
}

// A pitch `map-pitch-to-drum` named plays its drum instead, unless a `set-drum` around it picks one.
function mappedDrumOf(thread: MusicThreadMemory, semitone: number | undefined): string | undefined {
  if (semitone === undefined || thread.drumForPitches !== null) return undefined;
  return thread.drumOfPitch[String(semitone)];
}

// Inside `map-pitch-to-drum` a pitch is mapped to its drum, by semitone, and not played. Gives back whether it was.
function mapToDrum(thread: MusicThreadMemory, semitone: number | undefined): boolean {
  if (thread.mappingDrum === null || semitone === undefined) return false;
  thread.drumOfPitch[String(semitone)] = thread.mappingDrum;
  return true;
}

// Adds one sound, with its neighbour and its `ratio-interval`s.
function addSoundOf(target: PitchTarget, pitch: PitchValue, hz: number, text: string) {
  addSound(target, hz, text);
  addNeighbour(target, pitch);
  for (const ratio of target.thread.ratioIntervals) {
    addSound(target, hz * ratio, centsText(hz * ratio, target.tuning));
  }
}

// Inside `ratio-transpose` the hertz no longer match the pitch's name, so the note is named by its cents.
function addNamedPitch(target: PitchTarget, pitch: PitchValue) {
  const { thread, tuning, ratio } = target;
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return;
  target.note.namedPitches.push(pitch);
  const mappedDrum = mappedDrumOf(thread, semitone);
  if (mappedDrum !== undefined) {
    target.note.drums.push({ drum: mappedDrum, block: target.block });
    return;
  }
  const hz = tunedHertz(pitch, tuning) * ratio;
  addSoundOf(target, pitch, hz, ratio === 1 ? pitchToText(pitch) : centsText(hz, tuning));
}

function applyChange(pitch: PitchValue, change: PitchChange, tuning: Tuning): PitchValue {
  if (change.kind === 'semitones')
    return transposePitch(pitch, Math.trunc(change.semitones), tuning);
  if (change.kind === 'accidental') return alterPitch(pitch, change.semitones, tuning);
  if (change.kind === 'set-accidental') return withAccidental(pitch, change.accidental);
  if (change.kind === 'scale-steps') return stepPitch(pitch, change.steps, tuning);
  return invertPitch(pitch, change.inversion, tuning);
}

// An invert mirrors the part of a semitone too, so it goes the other way.
function partAfter(partSemitones: number, change: PitchChange): number {
  if (change.kind === 'semitones')
    return partSemitones + change.semitones - Math.trunc(change.semitones);
  if (change.kind === 'invert') return -partSemitones;
  return partSemitones;
}

// A sharp or transposition inside an invert applies before the invert, and one outside after it: so the innermost goes first.
function movedPitch(thread: MusicThreadMemory, pitch: PitchValue, tuning: Tuning): MeasuredPitch {
  let changed = pitch;
  let partSemitones = 0;
  for (const change of thread.pitchChanges.toReversed()) {
    changed = applyChange(changed, change, tuning);
    partSemitones = partAfter(partSemitones, change);
  }
  return {
    pitch: { name: changed.name, octave: changed.octave + thread.octaveShift },
    partSemitones,
  };
}

function octaveInReach(pitch: PitchValue, tuning: Tuning): number {
  const semitone = semitoneOf(pitch, tuning) ?? 0;
  const lowest = semitoneOf(LOWEST_PITCH, tuning) ?? 0;
  if (semitone < lowest) return Math.max(pitch.octave, LOWEST_FULL_OCTAVE);
  return Math.min(pitch.octave, HIGHEST_OCTAVE);
}

/** A pitch changed by the pitch Holders around this point, innermost first, then moved by `set-octave` and kept from A 0 to octave 10. */
function changePitch(thread: MusicThreadMemory, pitch: PitchValue, tuning: Tuning): MeasuredPitch {
  const moved = movedPitch(thread, pitch, tuning);
  const octave = octaveInReach(moved.pitch, tuning);
  return { pitch: { name: moved.pitch.name, octave }, partSemitones: moved.partSemitones };
}

function ratioOfPart(partSemitones: number): number {
  return OCTAVE_RATIO ** (partSemitones / SEMITONES_PER_OCTAVE);
}

function addIntervals(target: PitchTarget, pitch: PitchValue) {
  const { thread, tuning } = target;
  for (const steps of thread.intervals) {
    addNamedPitch(target, intervalPitch(pitch, steps, tuning));
  }
  for (const semitones of thread.semitoneIntervals) {
    addNamedPitch(target, transposePitch(pitch, semitones, tuning));
  }
  for (const chordNote of thread.chordIntervals) {
    addNamedPitch(target, chordPitch(pitch, chordNote, tuning));
  }
}

function addChangedPitch(target: PitchTarget, pitch: PitchValue) {
  addNamedPitch(target, pitch);
  addIntervals(target, pitch);
}

// Adds a pitch to the note, or inside `arpeggio`, to one part of the note for each of its chord notes.
function addEachTurn(
  target: PitchTarget,
  pitch: PitchValue,
  addTurn: (target: PitchTarget, pitch: PitchValue) => void,
) {
  const { thread, note, tuning } = target;
  if (thread.arpeggio.length === 0) {
    addTurn(target, pitch);
    return;
  }
  thread.arpeggio.forEach((chordNote, index) => {
    if (chordNote.isRest === true) return;
    const part = note.arpeggio[index] ?? {
      ...note,
      pitches: [],
      drums: [],
      neighbours: [],
      arpeggio: [],
      firstPitch: null,
      firstWrittenPitch: null,
      namedPitches: [],
    };
    note.arpeggio[index] = part;
    addTurn({ ...target, note: part }, chordPitch(pitch, chordNote, tuning));
  });
}

// Inside define-mode a custom temperament counts semitones, as pitch-number does there, not its own steps.
function modeNumberOf(
  pitch: PitchValue,
  semitone: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  if (customStepsPerOctave(tuning) === undefined) return pitchNumberOf(pitch, thread, tuning);
  return semitone - semitoneOfNumber(0, thread, tuning);
}

// A block adds through its own player, so each sound knows the block that gave it.
function targetOf(player: Player, note: NoteBeingBuilt): PitchTarget {
  const thread = player.ctx.memory(musicMemory);
  const tuning = tuningOf(player.settings, thread);
  return { thread, note, tuning, block: player.ctx.block, ratio: thread.ratio };
}

/** Adds a pitch to a note, changed by the pitch blocks around it, plus a pitch for each interval around it. */
export function addPitch(player: Player, note: NoteBeingBuilt, pitch: PitchValue): void {
  const plainTarget = targetOf(player, note);
  const { thread, tuning } = plainTarget;
  const moved = changePitch(thread, pitch, tuning);
  const changed = moved.pitch;
  const target = { ...plainTarget, ratio: plainTarget.ratio * ratioOfPart(moved.partSemitones) };
  const semitone = semitoneOf(changed, tuning);
  if (thread.definingMode !== null && semitone !== undefined) {
    thread.definingMode.push(modeNumberOf(changed, semitone, thread, tuning));
    return;
  }
  if (mapToDrum(thread, semitone)) return;
  thread.measuredPitches?.push(moved);
  note.firstPitch ??= changed;
  note.firstWrittenPitch ??= pitch;
  addEachTurn(target, changed, addChangedPitch);
}

function isSamePitch(first: PitchValue, second: PitchValue): boolean {
  return first.name === second.name && first.octave === second.octave;
}

// Hertz turns into the nearest pitch and its cents, so the pitch Holders and intervals change it like a named pitch.
/** Adds a pitch given in hertz, as the `hertz` block does. Unchanged, it plays at exactly these hertz. */
export function addHertz(player: Player, note: NoteBeingBuilt, hz: number): void {
  const plainTarget = targetOf(player, note);
  const { thread, tuning } = plainTarget;
  const nearestSemitone = semitoneFromHertz(hz, tuning.a4);
  const nearest = pitchFromSemitone(nearestSemitone, 'letters', tuning, 'flat');
  // Hertz keep their own octave, so a pitch people can't hear stays unheard.
  const moved = movedPitch(thread, nearest, tuning);
  const changed = moved.pitch;
  const ratio = plainTarget.ratio * ratioOfPart(moved.partSemitones);
  // The intervals and neighbours keep how far the hertz are from the nearest pitch.
  const target = { ...plainTarget, ratio: ratio * (hz / tunedHertz(nearest, tuning)) };
  // Hertz map to a drum, and play one, by their nearest pitch.
  const semitone = semitoneOf(changed, tuning);
  if (mapToDrum(thread, semitone)) return;
  const mappedDrum = mappedDrumOf(thread, semitone);
  if (mappedDrum !== undefined) {
    note.drums.push({ drum: mappedDrum, block: target.block });
    return;
  }
  thread.measuredPitches?.push(moved);
  note.firstPitch ??= changed;
  note.firstWrittenPitch ??= nearest;
  const changedHz = isSamePitch(changed, nearest)
    ? hz * ratio
    : tunedHertz(changed, tuning) * target.ratio;
  addEachTurn(target, changed, (turn, pitch) => {
    if (!isSamePitch(pitch, changed)) {
      addChangedPitch(turn, pitch);
      return;
    }
    addSoundOf(turn, pitch, changedHz, hertzText(changedHz));
    addIntervals(turn, pitch);
  });
}
