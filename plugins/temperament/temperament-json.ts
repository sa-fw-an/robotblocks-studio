// Temperament .json files: a name, a count of pitches, and their ratios from 1 up to the octave.
// A file is only read as text and checked; nothing in it ever runs.
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { CustomTemperament } from '../music/services';
import { writeRatio } from './custom-ratios';
import type { ScalaProblem } from './scala-file';
import type { ShownTemperament } from './temperament-steps';

// A file with more pitches than this is refused, like a .scl file.
const MOST_PITCHES = 500;
// The first ratio may be this far from 1 and still count as 1/1.
const ONE_LEEWAY = 1e-6;
const JSON_INDENT = 2;

/** A .json file of the temperament shown: its pitches' ratios, 1 first, then each step, then the octave. */
export function writeTemperamentJson(name: string, shown: ShownTemperament): string {
  const ratios = [...shown.steps.map((step) => step.ratio), shown.octave.ratio];
  const file = { name, pitchNumber: shown.steps.length, ratios };
  return `${JSON.stringify(file, null, JSON_INDENT)}\n`;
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

// The ratios, when they are numbers that start at 1 and rise.
function readRatios(ratios: PlainValue | undefined, count: number): number[] | undefined {
  if (!Array.isArray(ratios) || ratios.length !== count + 1) return undefined;
  const numbers = ratios.map((ratio) => (typeof ratio === 'number' ? ratio : Number.NaN));
  const isRising = numbers.every((ratio, place) =>
    place === 0 ? Math.abs(ratio - 1) <= ONE_LEEWAY : ratio > (numbers[place - 1] ?? 1),
  );
  return isRising && numbers.every(Number.isFinite) ? numbers : undefined;
}

/** Reads a temperament from a .json file's text into the custom temperament, or says why it can't. */
export function readTemperamentJson(text: string): CustomTemperament | ScalaProblem {
  const parsed = readJsonText(text);
  if (!isPlainObject(parsed)) return { problem: 'badJson' };
  const count = parsed.pitchNumber;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > MOST_PITCHES) {
    return { problem: 'badJson' };
  }
  const ratios = readRatios(parsed.ratios, count);
  if (ratios === undefined) return { problem: 'badJson' };
  const steps = ratios.slice(1, -1).map(writeRatio);
  return { ratios: ['1/1', ...steps], octave: writeRatio(ratios.at(-1) ?? 2) };
}
