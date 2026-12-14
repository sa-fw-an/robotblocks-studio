import type { ScorePitch } from './services';
import type { PlayedPitch } from './played-notes';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// Fixed do: do is always C, as music names pitches.
const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const EAST_INDIAN = ['sa', 're', 'ga', 'ma', 'pa', 'dha', 'ni'];
const LETTER_STEPS = [0, 2, 4, 5, 7, 9, 11];
// Each of the 12 semitones above C, spelled with sharps and with flats.
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
const A4_MIDI_NUMBER = 69;
// MIDI numbers count from C in octave -1.
const OCTAVE_OF_MIDI_ZERO = -1;

// A name and its octave at the start, like `fa♯ 4` or `E 5 +2¢`.
const NAME_AND_OCTAVE = /^\s*([^\d\s-]+)\s*(-?\d+)/u;
const ACCIDENTALS: Record<string, number> = {
  '#': 1,
  '♯': 1,
  b: -1,
  '♭': -1,
  x: 2,
  '𝄪': 2,
  '𝄫': -2,
};

function readAlter(signs: string): number | undefined {
  let alter = 0;
  for (const sign of signs) {
    const change = ACCIDENTALS[sign];
    if (change === undefined) return undefined;
    alter += change;
  }
  return alter;
}

// Solfège first, so `sol` isn't read as `sa`, then East Indian names, then letters.
function readBase(name: string): { letter: string; rest: string } | undefined {
  const lower = name.toLowerCase();
  for (const names of [SOLFEGE, EAST_INDIAN]) {
    const index = names.findIndex((base) => lower.startsWith(base));
    const letter = LETTERS[index];
    if (letter !== undefined) return { letter, rest: name.slice(names[index]?.length ?? 0) };
  }
  const letter = LETTERS.find((base) => lower.startsWith(base.toLowerCase()));
  return letter === undefined ? undefined : { letter, rest: name.slice(1) };
}

/** Reads a pitch name like `sol 4`, `B♭ 3` or `fa♯ 4 +2¢`. Gives undefined for anything else, like `440 Hz`. */
export function readPitchName(text: string): ScorePitch | undefined {
  const match = NAME_AND_OCTAVE.exec(text);
  if (match === null) return undefined;
  const base = readBase(match[1] ?? '');
  if (base === undefined) return undefined;
  const alter = readAlter(base.rest);
  if (alter === undefined) return undefined;
  return { step: base.letter, alter, octave: Number(match[2]) };
}

/** A written pitch's MIDI number, where middle C (C4) is 60. */
export function midiNumberOf(pitch: ScorePitch): number {
  const step = LETTER_STEPS[LETTERS.indexOf(pitch.step)] ?? 0;
  return (pitch.octave - OCTAVE_OF_MIDI_ZERO) * SEMITONES_PER_OCTAVE + step + pitch.alter;
}

function exactMidiNumber(hz: number, a4: number): number {
  return A4_MIDI_NUMBER + SEMITONES_PER_OCTAVE * Math.log2(hz / a4);
}

function nearestMidiNumber(hz: number, a4: number): number {
  return Math.round(exactMidiNumber(hz, a4));
}

/** How many cents a pitch in hertz sounds above the nearest key, from -50 to 50. */
export function centsOffKey(hz: number, a4: number): number {
  const exact = exactMidiNumber(hz, a4);
  return (exact - Math.round(exact)) * CENTS_PER_SEMITONE;
}

function spellMidiNumber(midiNumber: number, isFlat: boolean): ScorePitch {
  const inOctave =
    ((midiNumber % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const name = (isFlat ? FLAT_NAMES : SHARP_NAMES)[inOctave] ?? 'C';
  return {
    step: name.charAt(0),
    alter: readAlter(name.slice(1)) ?? 0,
    octave: Math.floor(midiNumber / SEMITONES_PER_OCTAVE) + OCTAVE_OF_MIDI_ZERO,
  };
}

/** How the score spells pitches it can only work out from hertz. */
export type Spelling = { a4: number; isFlat: boolean };

// The name is kept when it matches what sounded; a moved or retuned pitch is named from its hertz instead.
/** The written pitch of a played pitch, or undefined when it has neither a name nor hertz. */
export function spellPitch(played: PlayedPitch, spelling: Spelling): ScorePitch | undefined {
  const named = readPitchName(played.text);
  if (played.hz === undefined) return named;
  const sounded = nearestMidiNumber(played.hz, spelling.a4);
  if (named !== undefined && midiNumberOf(named) === sounded) return named;
  return spellMidiNumber(sounded, spelling.isFlat);
}
