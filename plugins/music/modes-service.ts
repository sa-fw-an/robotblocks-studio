import { edoStepsOf, EQUAL_PREFIX } from './edo-steps';
import { listModes, modeOffsets } from './modes';
import { pitchFromSemitone } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { INTERVAL_TEMPERAMENTS } from './interval-temperaments';
import { readPitchName, writePitchName } from './pitch-names';
import type { PitchName } from './pitch-names';
import { SEMITONES_PER_OCTAVE, withinSteps } from './scales';
import type { EqualTemperament, ModeInSteps, MusicModesService } from './services';
import { EQUAL_TEMPERAMENT, ratiosOf, TEMPERAMENT_NAMES } from './temperaments';

// Only the spelling is read, never hertz, so any A4 does.
const SPELLING_A4_HZ = 440;

/** The mode's own key on C with fixed do, so each note keeps the letter `set-key` gives it there, like E♭ in C minor. */
export function tuningOnC(mode: string): Tuning {
  return {
    key: { tonic: 'C', mode },
    scale: { tonic: 0, offsets: modeOffsets(mode) },
    isMovableDo: false,
    a4: SPELLING_A4_HZ,
    temperament: EQUAL_TEMPERAMENT,
  };
}

// Each note is spelled as `set-key` spells it on C, then counted by fifths, as music plays it in that temperament.
/** The steps above the tonic of each note of a mode, in an octave of this many equal steps: in 19, major is 0 3 6 8 11 14 17. Notes that land on one step count once. */
export function modeStepsIn(mode: string, stepsPerOctave: number): number[] {
  const tuning = tuningOnC(mode);
  const steps = modeOffsets(mode).map((semitones) => {
    const pitch = pitchFromSemitone(semitones, 'letters', tuning);
    const name = readPitchName(pitch.name) ?? { base: 'C', accidental: 0 };
    return withinSteps(edoStepsOf(name, pitch.octave, stepsPerOctave), stepsPerOctave);
  });
  return [...new Set(steps)].sort((left, right) => left - right);
}

// The 12 semitones as letters, for a 12-step tuning that doesn't name its own notes.
const SEMITONE_LETTERS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Only the step count of a built-in tuning is read, so the custom settings never matter.
const NO_CUSTOM = { ratios: '', octave: '' };

function isSameName(first: PitchName, second: PitchName): boolean {
  return first.base === second.base && first.accidental === second.accidental;
}

// A tuning with more than 12 named notes, like 1/3-comma meantone, keeps C♯ and D♭ apart, so each spelled note finds its own step.
function modeStepsInTable(mode: string, noteNames: readonly PitchName[]): number[] {
  const tuning = tuningOnC(mode);
  return modeOffsets(mode).flatMap((semitones) => {
    const name = readPitchName(pitchFromSemitone(semitones, 'letters', tuning).name);
    const step = noteNames.findIndex((found) => name !== undefined && isSameName(found, name));
    return step === -1 ? [] : [step];
  });
}

function namesOfTable(temperament: string): PitchName[] | undefined {
  return INTERVAL_TEMPERAMENTS[temperament]?.noteNames.map(
    (text) => readPitchName(text) ?? { base: 'C', accidental: 0 },
  );
}

/** The letter names of each step of one of music's tunings that are not equal, as a pitch slot saves them, like `Db`. Undefined for the equal ones. */
export function stepNamesOf(temperament: string): string[] | undefined {
  if (temperament === 'equal' || temperament.startsWith(EQUAL_PREFIX)) return undefined;
  const names = namesOfTable(temperament);
  if (names !== undefined) return names.map(writePitchName);
  const ratios = ratiosOf(temperament, NO_CUSTOM);
  return ratios?.length === SEMITONES_PER_OCTAVE ? SEMITONE_LETTERS : undefined;
}

/** The steps of a mode in one of music's tunings: counted by fifths in an equal one, by its own note names in one with more than 12, else the semitones. */
export function modeStepsInTemperament(mode: string, temperament: string): number[] {
  const equal = listEqualTemperaments().find((found) => found.temperament === temperament);
  if (equal !== undefined) return modeStepsIn(mode, equal.stepsPerOctave);
  const names = namesOfTable(temperament);
  if (names === undefined || names.length === SEMITONES_PER_OCTAVE) return modeOffsets(mode);
  return modeStepsInTable(mode, names);
}

function stepCountOf(temperament: string): number {
  return ratiosOf(temperament, NO_CUSTOM)?.length ?? SEMITONES_PER_OCTAVE;
}

/** Music's equal temperaments, by their steps to the octave: `equal` has 12, `equal-19` has 19. */
export function listEqualTemperaments(): EqualTemperament[] {
  const equal = { temperament: 'equal', stepsPerOctave: SEMITONES_PER_OCTAVE };
  const others = TEMPERAMENT_NAMES.filter((name) => name.startsWith(EQUAL_PREFIX)).map((name) => ({
    temperament: name,
    stepsPerOctave: Number(name.slice(EQUAL_PREFIX.length)),
  }));
  return [equal, ...others].sort((left, right) => left.stepsPerOctave - right.stepsPerOctave);
}

/** Makes the `music.modes` service. */
export function makeModesService(): MusicModesService {
  return {
    listModes,
    listModesInSteps: (stepsPerOctave): ModeInSteps[] =>
      listModes().map(({ name }) => ({
        name,
        steps: modeStepsIn(name, stepsPerOctave),
        stepsPerOctave,
      })),
    listEqualTemperaments,
    listModesInTemperament: (temperament): ModeInSteps[] =>
      listModes().map(({ name }) => ({
        name,
        steps: modeStepsInTemperament(name, temperament),
        stepsPerOctave: stepCountOf(temperament),
      })),
    stepNames: stepNamesOf,
  };
}
