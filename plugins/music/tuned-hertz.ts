import { edoStepsOf, edoStepsPerOctave } from './edo-steps';
import { intervalName } from './interval-names';
import { INTERVAL_TEMPERAMENTS } from './interval-temperaments';
import type { IntervalTemperament } from './interval-temperaments';
import { hertzOf, pitchFromSemitone, semitoneFromHertz, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import {
  isSolfege,
  LETTERS,
  NOTES_PER_OCTAVE,
  pitchNameToText,
  readPitchName,
  SOLFEGE,
} from './pitch-names';
import type { PitchValue } from './pitch-names';
import { OCTAVE_RATIO, SEMITONES_PER_OCTAVE } from './scales';

// Counting starts from A0, four octaves below A4.
const OCTAVES_BELOW_A4 = 4;
const A4_OCTAVE = 4;
const A_NAME = { base: 'A', accidental: 0 };

/** A pitch as a letter name with ♯ and ♭, like `E♭`: movable solfège is spelled by the key first. */
export function letterPitch(pitch: PitchValue, tuning: Tuning): PitchValue {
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

/** The steps above C0 of a pitch in an equal temperament, by its letter name: movable solfège is spelled by the key first. */
export function edoStepsOfPitch(pitch: PitchValue, tuning: Tuning, stepsPerOctave: number): number {
  const letter = letterPitch(pitch, tuning);
  const name = readPitchName(letter.name) ?? { base: 'C', accidental: 0 };
  return edoStepsOf(name, letter.octave, stepsPerOctave);
}

// Equal temperaments count steps from A4 by each note's own name, so A4 is always the A4 setting.
function edoHertz(pitch: PitchValue, tuning: Tuning, stepsPerOctave: number): number {
  const steps =
    edoStepsOfPitch(pitch, tuning, stepsPerOctave) - edoStepsOf(A_NAME, A4_OCTAVE, stepsPerOctave);
  return tuning.a4 * OCTAVE_RATIO ** (steps / stepsPerOctave);
}

// The base pitch's hertz comes from its ratio above C, counted from A: C4 is 264 in just intonation.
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

// Each note is tuned by its interval above the base pitch, so C♯ and D♭ can differ; an interval with no ratio plays in equal temperament.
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

/** The step of our own meantone or the custom list nearest a semitone (from C0), counted from the base pitch. */
export function stepOfSemitone(semitone: number, tuning: Tuning): number {
  const { ratios, base } = tuning.temperament;
  const baseSemitone = semitoneOf(base, tuning) ?? 0;
  return Math.round(((semitone - baseSemitone) * ratios.length) / SEMITONES_PER_OCTAVE);
}

// Each octave of steps up is one more octave ratio, so a custom octave of 3/1 makes C5 three times C4.
/** The hertz of a step of our own meantone or the custom list, counted from the base pitch, which keeps its equal-temperament hertz. */
export function stepHertz(step: number, tuning: Tuning): number {
  const { ratios, octaveRatio, base } = tuning.temperament;
  const baseSemitone = semitoneOf(base, tuning) ?? 0;
  const octaves = Math.floor(step / ratios.length);
  const ratio = ratios[step - octaves * ratios.length] ?? 1;
  return hertzOf(baseSemitone, tuning.a4) * octaveRatio ** octaves * ratio;
}

/** The step of our own meantone or the custom list nearest some hertz, counted from the base pitch: `stepHertz` the other way. */
export function stepOfHertz(hz: number, tuning: Tuning): number {
  const { ratios, octaveRatio } = tuning.temperament;
  const octaves = Math.floor(Math.log(hz / stepHertz(0, tuning)) / Math.log(octaveRatio));
  const withinOctave = hz / stepHertz(octaves * ratios.length, tuning);
  // The octave ratio closes the list, so a pitch just below the next octave rounds up to it.
  const closing = [...ratios, octaveRatio];
  const distance = (ratio: number) => Math.abs(Math.log(withinOctave / ratio));
  const nearest = closing.reduce(
    (best, ratio, index) => (distance(ratio) < distance(closing[best] ?? 1) ? index : best),
    0,
  );
  return octaves * ratios.length + nearest;
}

/** The hertz of a pitch in the thread's temperament and A4 tuning, worked out for each kind of tuning. */
export function tunedHertz(pitch: PitchValue, tuning: Tuning): number {
  const semitone = semitoneOf(pitch, tuning) ?? 0;
  const { name } = tuning.temperament;
  if (name === 'equal') return hertzOf(semitone, tuning.a4);
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave !== undefined) return edoHertz(pitch, tuning, stepsPerOctave);
  const table = INTERVAL_TEMPERAMENTS[name];
  if (table !== undefined)
    return intervalHertz({ letter: letterPitch(pitch, tuning), semitone }, tuning, table);
  // Our own meantone and the custom list play each pitch at its nearest step.
  return stepHertz(stepOfSemitone(semitone, tuning), tuning);
}

const CENTS_PER_OCTAVE = 1200;

function centsBetween(hz: number, other: number): number {
  return CENTS_PER_OCTAVE * Math.log2(hz / other);
}

// In a tuning with named notes, the nearest is one of its notes; otherwise the nearest of the 12 semitones.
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
