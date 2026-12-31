// Mode files: a .scl file of the mode's pitches in cents, or a .json file of its gaps in steps.
// A file is only read as text and checked; nothing in it ever runs.
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { FEWEST_STEPS, MOST_STEPS, offsetsOf, stepsOfOffsets } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { EQUAL_STEPS } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

/** A mode read from a file: the name it gives, and the wheel's mode, in as many steps as the file's octave has. */
export type ModeFile = { name: string; mode: WheelMode };

/** The steps a file's pitches may land on: a tuning, and each step's cents above the tonic. */
export type StepGrid = { tuning: string; cents: readonly number[] };

/** Why a mode file can't be read: the key of its words. */
export type ModeFileProblem = { problem: string };

const CENTS_PER_OCTAVE = 1200;
// A .scl pitch may be this far off a step and still count as on it.
const CENTS_LEEWAY = 0.5;
const CENTS_DECIMALS = 2;
const JSON_INDENT = 2;

/** The steps from each note in the mode to the next, round to the octave, like 2 2 1 2 2 2 1 for major. */
export function gapsOf(steps: ModeSteps): number[] {
  const inMode = offsetsOf(steps);
  return inMode.map((step, place) => (inMode[place + 1] ?? steps.length) - step);
}

/** The cents of each of so many equal steps above the tonic. */
export function equalCents(stepsPerOctave: number): number[] {
  return Array.from({ length: stepsPerOctave }, (_cents, step) => {
    return (step * CENTS_PER_OCTAVE) / stepsPerOctave;
  });
}

/** A .scl file of the mode: each pitch above the tonic in cents, from the tuning's own steps, ending with the octave. */
export function writeModeScala(
  fileName: string,
  name: string,
  steps: ModeSteps,
  cents: readonly number[],
): string {
  const pitches = [
    ...offsetsOf(steps)
      .slice(1)
      .map((step) => cents[step] ?? 0),
    CENTS_PER_OCTAVE,
  ];
  const written = pitches.map((value) => value.toFixed(CENTS_DECIMALS));
  return `${[`! ${fileName}`, '!', name, String(written.length), ...written].join('\n')}\n`;
}

/** A .json file of the mode: its name, the steps of the octave it sits on, its gaps, and its tuning when not equal steps. */
export function writeModeJson(name: string, mode: WheelMode): string {
  const { steps, tuning } = mode;
  const file = { name, edo: steps.length, pattern: gapsOf(steps) };
  const written = tuning === EQUAL_STEPS ? file : { ...file, temperament: tuning };
  return `${JSON.stringify(written, null, JSON_INDENT)}\n`;
}

// A pitch word is cents when it has a dot, else a ratio like 3/2 or a whole number like 2.
function centsOfWord(word: string): number | undefined {
  if (word.includes('.')) return /^(\d+\.\d*|\.\d+)$/.test(word) ? Number(word) : undefined;
  const match = /^(\d+)(?:\/(\d+))?$/.exec(word);
  if (match === null) return undefined;
  const ratio = Number(match[1]) / Number(match[2] ?? '1');
  return ratio > 0 && Number.isFinite(ratio) ? CENTS_PER_OCTAVE * Math.log2(ratio) : undefined;
}

// Each pitch must sit on a step, rising, and the last one must be the octave.
function offsetsInGrid(cents: readonly number[], grid: StepGrid): number[] | undefined {
  const isNear = (value: number, step: number) => Math.abs(value - step) <= CENTS_LEEWAY;
  const places = cents
    .slice(0, -1)
    .map((value) => grid.cents.findIndex((step) => isNear(value, step)));
  const isRising = places.every((place, at) => place > (places[at - 1] ?? 0));
  if (!isRising || !isNear(cents.at(-1) ?? 0, CENTS_PER_OCTAVE)) return undefined;
  return [0, ...places];
}

function equalGrids(): StepGrid[] {
  const counts = Array.from(
    { length: MOST_STEPS - FEWEST_STEPS + 1 },
    (_count, at) => FEWEST_STEPS + at,
  );
  return counts.map((count) => ({ tuning: EQUAL_STEPS, cents: equalCents(count) }));
}

// A mode on 12 steps also fits 24, 36 and 48, so the wheel's own steps are tried first, then the fewest equal steps that fit.
function modeOfCents(cents: readonly number[], wheel: StepGrid): WheelMode | ModeFileProblem {
  for (const grid of [wheel, ...equalGrids()]) {
    const offsets = offsetsInGrid(cents, grid);
    if (offsets !== undefined) {
      return { steps: stepsOfOffsets(offsets, grid.cents.length), tuning: grid.tuning };
    }
  }
  return { problem: 'notEqual' };
}

function isCount(line: string): boolean {
  return /^\d+$/.test(line);
}

// The line that gives the count, then the pitch lines. What stands after the last pitch is left out.
function readCounted(
  [countLine = '', ...rest]: readonly string[],
  name: string,
  wheel: StepGrid,
): ModeFile | ModeFileProblem {
  const count = Number(countLine);
  if (!isCount(countLine) || count < 1 || rest.length < count) return { problem: 'badScala' };
  const cents = rest.slice(0, count).map((line) => centsOfWord(line.split(/\s+/, 1)[0] ?? ''));
  if (cents.some((value) => value === undefined)) return { problem: 'badScala' };
  const mode = modeOfCents(
    cents.filter((value) => value !== undefined),
    wheel,
  );
  if ('problem' in mode) return mode;
  return { name, mode };
}

// The description, which may be empty, then the count and the pitches. Lines starting with `!` are comments.
function readModeScala(
  text: string,
  fallbackName: string,
  wheel: StepGrid,
): ModeFile | ModeFileProblem {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('!'));
  const [first = '', second = ''] = lines;
  const described = readCounted(lines.slice(1), first, wheel);
  if (!isCount(first)) return described;
  // A first line of only digits is the count when the file has no description, else a description like `12`.
  const withoutDescription = readCounted(lines, fallbackName, wheel);
  if (!isCount(second)) return withoutDescription;
  const isWhole = lines.length === Number(first) + 1 && !('problem' in withoutDescription);
  return isWhole ? withoutDescription : described;
}

// The text as plain values, or undefined when it isn't JSON.
function readJsonText(text: string): PlainValue | undefined {
  try {
    // Only JSON.parse reads the text: nothing in it is ever run. A checked boundary.
    return JSON.parse(text) as PlainValue;
  } catch {
    return undefined;
  }
}

// The gaps, when the pattern is a list of whole numbers above 0.
function readGaps(pattern: PlainValue | undefined): number[] | undefined {
  if (!Array.isArray(pattern)) return undefined;
  const gaps = pattern.map(Number);
  const isWhole = pattern.every((gap) => Number.isInteger(gap)) && gaps.every((gap) => gap > 0);
  return isWhole && gaps.length > 0 ? gaps : undefined;
}

function isStepCount(edo: PlainValue | undefined): edo is number {
  return Number.isInteger(edo) && Number(edo) >= FEWEST_STEPS && Number(edo) <= MOST_STEPS;
}

// A file of the wheel's own tuning keeps it; any other tuning is read as equal steps.
function tuningOfJson(temperament: PlainValue | undefined, edo: number, wheel: StepGrid): string {
  const isWheels = temperament === wheel.tuning && edo === wheel.cents.length;
  return isWheels ? wheel.tuning : EQUAL_STEPS;
}

// The parsed file is unknown data, so each field is checked before it is used.
function readModeJson(
  text: string,
  fallbackName: string,
  wheel: StepGrid,
): ModeFile | ModeFileProblem {
  const parsed = readJsonText(text);
  if (!isPlainObject(parsed)) return { problem: 'badJson' };
  const gaps = readGaps(parsed.pattern);
  if (gaps === undefined) return { problem: 'badJson' };
  const { edo } = parsed;
  if (!isStepCount(edo) || gaps.reduce((sum, gap) => sum + gap, 0) !== edo) {
    return { problem: 'notEqual' };
  }
  const offsets = gaps.map((_gap, place) =>
    gaps.slice(0, place).reduce((sum, gap) => sum + gap, 0),
  );
  const name = typeof parsed.name === 'string' && parsed.name !== '' ? parsed.name : fallbackName;
  const tuning = tuningOfJson(parsed.temperament, edo, wheel);
  return { name, mode: { steps: stepsOfOffsets(offsets, edo), tuning } };
}

/** Reads a mode from a .scl or .json file's text, by the file's name. A .scl file says no steps, so it lands on the wheel's own when it fits. */
export function readModeFile(
  fileName: string,
  text: string,
  wheel: StepGrid,
): ModeFile | ModeFileProblem {
  const lower = fileName.toLowerCase();
  const fallbackName = fileName.replace(/\.[^.]*$/, '');
  if (lower.endsWith('.json')) return readModeJson(text, fallbackName, wheel);
  if (lower.endsWith('.scl')) return readModeScala(text, fallbackName, wheel);
  return { problem: 'wrongType' };
}
