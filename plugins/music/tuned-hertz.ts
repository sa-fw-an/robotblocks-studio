import { edoNoteNames, edoStepsOf } from './edo-names';
import { intervalName } from './interval-names';
import { INTERVAL_TEMPERAMENTS } from './interval-temperaments';
import type { IntervalTemperament } from './interval-temperaments';
import { hertzOf, pitchFromSemitone, semitoneFromHertz, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { isSolfege, LETTERS, pitchNameToText, readPitchName, SOLFEGE } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';

const OCTAVE_RATIO = 2;
const NOTES_PER_OCTAVE = 7;
// v3 counts from A0, four octaves below A4.
const OCTAVES_BELOW_A4 = 4;
const A_IN_TWELFTHS = 9;

/** A pitch as a letter name with ♯ and ♭, like `E♭`: movable solfège is spelled by the key first. */
function letterPitch(pitch: PitchValue, tuning: Tuning): PitchValue {
  const name = readPitchName(pitch.name);
  if (name === undefined || !isSolfege(name))
    return { ...pitch, name: pitchNameToText(pitch.name) };
  if (tuning.isMovableDo)
    return letterPitch(
      pitchFromSemitone(semitoneOf(pitch, tuning) ?? 0, 'letters', tuning),
      tuning,
    );
  const letter = LETTERS[SOLFEGE.indexOf(name.base)] ?? 'C';
  return {
    name: pitchNameToText(letter + pitch.name.slice(name.base.length)),
    octave: pitch.octave,
  };
}

// v3's equal temperaments count steps from A0 by each note's own name, so A4 is always the A4 setting (v3 pitchToFrequency).
function edoHertz(
  letter: PitchValue,
  semitone: number,
  stepsPerOctave: number,
  a4: number,
): number {
  const names = edoNoteNames(stepsPerOctave);
  const aStep = names.includes('A')
    ? names.indexOf('A')
    : Math.round((A_IN_TWELFTHS * stepsPerOctave) / SEMITONES_PER_OCTAVE);
  const steps = edoStepsOf({ ...letter, semitone }, stepsPerOctave);
  return (
    a4 * OCTAVE_RATIO ** ((steps - OCTAVES_BELOW_A4 * stepsPerOctave - aStep) / stepsPerOctave)
  );
}

// The base pitch's hertz comes from its ratio above C, counted from A, as v3 does: C4 is 264 in just intonation.
function baseHertz(
  base: PitchValue,
  baseSemitone: number,
  table: IntervalTemperament,
  a4: number,
): number {
  const index = table.noteNames.indexOf(base.name);
  const aRatio = table.ratios[table.noteNames.indexOf('A')] ?? 1;
  if (index === -1) return hertzOf(baseSemitone, a4);
  const a0 = a4 / OCTAVE_RATIO ** OCTAVES_BELOW_A4;
  return (a0 / aRatio) * (table.ratios[index] ?? 1) * OCTAVE_RATIO ** base.octave;
}

function letterSteps(pitch: PitchValue): number {
  return pitch.octave * NOTES_PER_OCTAVE + LETTERS.indexOf(readPitchName(pitch.name)?.base ?? 'C');
}

// v3 tunes each note by its interval above the base pitch, so C♯ and D♭ can differ; an interval it has no ratio for plays in equal temperament.
function intervalHertz(
  pitch: { letter: PitchValue; semitone: number },
  tuning: Tuning,
  table: IntervalTemperament,
): number {
  const base = letterPitch(tuning.temperament.base, tuning);
  const baseSemitone = semitoneOf(base, tuning) ?? 0;
  const letterGap = letterSteps(pitch.letter) - letterSteps(base);
  let octaves = Math.floor(letterGap / NOTES_PER_OCTAVE);
  let steps = letterGap - octaves * NOTES_PER_OCTAVE;
  let semitones = pitch.semitone - baseSemitone - octaves * SEMITONES_PER_OCTAVE;
  if (steps === 0 && semitones < 0) {
    octaves -= 1;
    steps = NOTES_PER_OCTAVE;
    semitones += SEMITONES_PER_OCTAVE;
  }
  const ratio = table.intervals[intervalName(steps, semitones)];
  if (ratio === undefined) return hertzOf(pitch.semitone, tuning.a4);
  return baseHertz(base, baseSemitone, table, tuning.a4) * ratio * OCTAVE_RATIO ** octaves;
}

// Our own meantone and the custom list count steps from the base pitch, playing each pitch at its nearest step.
// Each 12 semitones up is one more octave ratio, so a custom octave of 3/1 makes C5 three times C4, as in v3.
function stepHertz(semitone: number, tuning: Tuning): number {
  const { ratios, octaveRatio, base } = tuning.temperament;
  const baseSemitone = semitoneOf(base, tuning) ?? 0;
  const stepsPerOctave = ratios.length;
  const step = Math.round(((semitone - baseSemitone) * stepsPerOctave) / SEMITONES_PER_OCTAVE);
  const octaves = Math.floor(step / stepsPerOctave);
  const ratio = ratios[step - octaves * stepsPerOctave] ?? 1;
  return hertzOf(baseSemitone, tuning.a4) * octaveRatio ** octaves * ratio;
}

const EQUAL_PREFIX = 'equal-';

/** The hertz of a pitch in the thread's temperament and A4 tuning, as v3 works it out for each kind of tuning (07 §8). */
export function tunedHertz(pitch: PitchValue, tuning: Tuning): number {
  const semitone = semitoneOf(pitch, tuning) ?? 0;
  const { name } = tuning.temperament;
  if (name === 'equal') return hertzOf(semitone, tuning.a4);
  if (name.startsWith(EQUAL_PREFIX)) {
    return edoHertz(
      letterPitch(pitch, tuning),
      semitone,
      tuning.temperament.ratios.length,
      tuning.a4,
    );
  }
  const table = INTERVAL_TEMPERAMENTS[name];
  if (table !== undefined)
    return intervalHertz({ letter: letterPitch(pitch, tuning), semitone }, tuning, table);
  return stepHertz(semitone, tuning);
}

const CENTS_PER_OCTAVE = 1200;

function centsBetween(hz: number, other: number): number {
  return CENTS_PER_OCTAVE * Math.log2(hz / other);
}

// In a tuning with named notes, the nearest is one of its notes; otherwise the nearest of the 12 semitones (v3 frequencyToPitch).
/** The pitch nearest to some hertz in the thread's tuning, spelled with flats, and how many cents above it they are. */
export function nearestPitch(hz: number, tuning: Tuning): { pitch: PitchValue; cents: number } {
  const table = INTERVAL_TEMPERAMENTS[tuning.temperament.name];
  if (table === undefined) {
    const semitone = semitoneFromHertz(hz, tuning.a4);
    const pitch = pitchFromSemitone(semitone, 'letters', tuning, 'flat');
    return { pitch, cents: centsBetween(hz, hertzOf(semitone, tuning.a4)) };
  }
  const a0 = tuning.a4 / OCTAVE_RATIO ** OCTAVES_BELOW_A4;
  const c0 = a0 / (table.ratios[table.noteNames.indexOf('A')] ?? 1);
  const octave = Math.floor(Math.log2(hz / c0));
  const candidates = [octave - 1, octave, octave + 1].flatMap((nearOctave) => {
    return table.noteNames.map((name, index) => {
      const noteHz = c0 * (table.ratios[index] ?? 1) * OCTAVE_RATIO ** nearOctave;
      return { pitch: { name, octave: nearOctave }, cents: centsBetween(hz, noteHz) };
    });
  });
  return candidates.reduce((best, candidate) =>
    Math.abs(candidate.cents) < Math.abs(best.cents) ? candidate : best,
  );
}
