import type { SettingsReader } from './player';
import type { MusicThreadMemory, NoteBeingBuilt, PitchChange } from './memory';
import { pitchFromSemitone, semitoneFromHertz, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { pitchToText } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { pitchNumberOf } from './pitch-numbers';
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
import { nearestPitch, tunedHertz } from './tuned-hertz';
import { tuningOf } from './thread-state';

// Every named pitch plays in octave 1 to 10.
const LOWEST_OCTAVE = 1;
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

// Inside the drums plugin's `set-drum`, every pitch plays that drum instead (11 §5.6).
// Inside `harmonic`, the pitch plays as that harmonic instead, so its name becomes hertz.
function addSound(thread: MusicThreadMemory, note: NoteBeingBuilt, hz: number, text: string) {
  if (thread.drumForPitches !== null) {
    note.drums.push(thread.drumForPitches);
    return;
  }
  if (thread.harmonic === 0) {
    note.pitches.push({ hz, text });
    return;
  }
  const harmonicHz = hz * (thread.harmonic + 1);
  note.pitches.push({ hz: harmonicHz, text: hertzText(harmonicHz) });
}

// Inside `neighbour`, each pitch also has the pitch a few scale steps (or semitones) away, for the note's middle part.
function addNeighbour(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  if (thread.neighbour === null || thread.drumForPitches !== null) return;
  const { move, steps } = thread.neighbour;
  const neighbour =
    move === 'scalar' ? stepPitch(pitch, steps, tuning) : transposePitch(pitch, steps, tuning);
  if (semitoneOf(neighbour, tuning) === undefined) return;
  const hz = tunedHertz(neighbour, tuning) * thread.ratio;
  note.neighbours.push({
    hz,
    text: thread.ratio === 1 ? pitchToText(neighbour) : centsText(hz, tuning),
  });
}

// Inside `ratio-transpose` the hertz no longer match the pitch's name, so the note is named by its cents.
function addNamedPitch(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  if (semitoneOf(pitch, tuning) === undefined) return;
  const hz = tunedHertz(pitch, tuning) * thread.ratio;
  note.namedPitches.push(pitch);
  addSound(thread, note, hz, thread.ratio === 1 ? pitchToText(pitch) : centsText(hz, tuning));
  addNeighbour(thread, note, pitch, tuning);
  for (const ratio of thread.ratioIntervals) {
    addSound(thread, note, hz * ratio, centsText(hz * ratio, tuning));
  }
}

function applyChange(pitch: PitchValue, change: PitchChange, tuning: Tuning): PitchValue {
  if (change.kind === 'semitones') return transposePitch(pitch, change.semitones, tuning);
  if (change.kind === 'accidental') return alterPitch(pitch, change.semitones, tuning);
  if (change.kind === 'set-accidental') return withAccidental(pitch, change.accidental);
  if (change.kind === 'scale-steps') return stepPitch(pitch, change.steps, tuning);
  return invertPitch(pitch, change.inversion, tuning);
}

// A sharp or transposition inside an invert applies before the invert, and one outside after it: so the innermost goes first.
function movedPitch(thread: MusicThreadMemory, pitch: PitchValue, tuning: Tuning): PitchValue {
  let changed = pitch;
  for (const change of thread.pitchChanges.toReversed()) {
    changed = applyChange(changed, change, tuning);
  }
  return { name: changed.name, octave: changed.octave + thread.octaveShift };
}

/** A pitch changed by the pitch Holders around this point, innermost first, then moved by `set-octave` and kept to octaves 1 to 10. */
function changePitch(thread: MusicThreadMemory, pitch: PitchValue, tuning: Tuning): PitchValue {
  const moved = movedPitch(thread, pitch, tuning);
  const octave = Math.min(Math.max(moved.octave, LOWEST_OCTAVE), HIGHEST_OCTAVE);
  return { name: moved.name, octave };
}

function addIntervals(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  for (const steps of thread.intervals) {
    addNamedPitch(thread, note, intervalPitch(pitch, steps, tuning), tuning);
  }
  for (const semitones of thread.semitoneIntervals) {
    addNamedPitch(thread, note, transposePitch(pitch, semitones, tuning), tuning);
  }
  for (const chordNote of thread.chordIntervals) {
    addNamedPitch(thread, note, chordPitch(pitch, chordNote, tuning), tuning);
  }
}

function addChangedPitch(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  addNamedPitch(thread, note, pitch, tuning);
  addIntervals(thread, note, pitch, tuning);
}

/** Adds a pitch to a note, changed by the pitch blocks around it, plus a pitch for each interval around it. */
export function addPitch(
  settings: SettingsReader,
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
): void {
  const tuning = tuningOf(settings, thread);
  const changed = changePitch(thread, pitch, tuning);
  const semitone = semitoneOf(changed, tuning);
  if (thread.definingMode !== null && semitone !== undefined) {
    thread.definingMode.push(pitchNumberOf(changed, thread, tuning));
    return;
  }
  note.firstPitch ??= changed;
  if (thread.arpeggio.length === 0) {
    addChangedPitch(thread, note, changed, tuning);
    return;
  }
  thread.arpeggio.forEach((chordNote, index) => {
    const part = note.arpeggio[index] ?? {
      ...note,
      pitches: [],
      drums: [],
      neighbours: [],
      arpeggio: [],
      firstPitch: null,
      namedPitches: [],
    };
    note.arpeggio[index] = part;
    addChangedPitch(thread, part, chordPitch(changed, chordNote, tuning), tuning);
  });
}

function isSamePitch(first: PitchValue, second: PitchValue): boolean {
  return first.name === second.name && first.octave === second.octave;
}

// Hertz turns into the nearest pitch and its cents, so the pitch Holders and intervals change it like a named pitch.
/** Adds a pitch given in hertz, as the `hertz` block does. Unchanged, it plays at exactly these hertz. */
export function addHertz(
  settings: SettingsReader,
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  hz: number,
): void {
  const tuning = tuningOf(settings, thread);
  const nearestSemitone = semitoneFromHertz(hz, tuning.a4);
  const nearest = pitchFromSemitone(nearestSemitone, 'letters', tuning, 'flat');
  // Hertz keep their own octave, so a pitch people can't hear stays unheard (07 §8).
  const changed = movedPitch(thread, nearest, tuning);
  note.firstPitch ??= nearest;
  const shift = isSamePitch(changed, nearest)
    ? 1
    : tunedHertz(changed, tuning) / tunedHertz(nearest, tuning);
  const changedHz = hz * shift * thread.ratio;
  addSound(thread, note, changedHz, hertzText(changedHz));
  addIntervals(thread, note, changed, tuning);
}
