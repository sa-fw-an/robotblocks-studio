// Scala .scl files, the common file for tunings: rewritten from v3's utils/tuningformats.js parseSclFile
// and widgets/temperament.js _exportScl. A file is only read as text; nothing in it ever runs.
import { writeRatio } from './custom-ratios';
import type { ShownTemperament, TemperamentStep } from './temperament-steps';

/** A temperament read from a .scl file: its description, its step ratios as the custom list writes them, 1/1 first, and its octave. */
export type ScalaTemperament = { description: string; ratios: string[]; octave: string };

/** Why a .scl file can't be read: the key of its words, and the line or counts the words name. */
export type ScalaProblem = { problem: string; params?: Record<string, string> };

const CENTS_PER_OCTAVE = 1200;
// v3 refuses a file with more pitches than this, so a broken file can't make a huge table.
const MOST_PITCHES = 500;
const CENTS_DECIMALS = 6;

function isComment(line: string): boolean {
  return line.startsWith('!');
}

// A pitch line is cents when it has a dot, else a ratio like 3/2, or a whole number like 2 (2/1).
// Anything after the first word is a note about the pitch, so it is left out, as the Scala rules say.
function readPitch(line: string): { text: string; ratio: number } | undefined {
  const word = line.split(/\s+/, 1)[0] ?? '';
  if (word.includes('.')) {
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(word)) return undefined;
    const ratio = 2 ** (Number(word) / CENTS_PER_OCTAVE);
    return { text: writeRatio(ratio), ratio };
  }
  const match = /^(\d+)(?:\/(\d+))?$/.exec(word);
  if (match === null) return undefined;
  const top = Number(match[1]);
  const bottom = Number(match[2] ?? '1');
  if (top <= 0 || bottom <= 0) return undefined;
  return { text: `${String(top)}/${String(bottom)}`, ratio: top / bottom };
}

function isRising(ratios: readonly number[]): boolean {
  return ratios.every((ratio, index) => ratio > (ratios[index - 1] ?? 1));
}

// Each line after the count must be a pitch, and there must be exactly `count` of them.
function readPitches(
  lines: readonly string[],
  count: number,
): { ratios: string[]; octave: string } | ScalaProblem {
  if (lines.length !== count) {
    const params = { expected: String(count), found: String(lines.length) };
    return { problem: 'wrongCount', params };
  }
  const read = [];
  for (const line of lines) {
    const pitch = readPitch(line);
    if (pitch === undefined) return { problem: 'badPitch', params: { line } };
    read.push(pitch);
  }
  if (!isRising(read.map((pitch) => pitch.ratio))) return { problem: 'notRising' };
  // The last pitch is where the scale repeats: the custom octave, 2/1 or any other ratio.
  const octave = read.at(-1)?.text ?? '';
  return { ratios: ['1/1', ...read.slice(0, -1).map((pitch) => pitch.text)], octave };
}

/** Reads a .scl file's text: a description line, a count, then one pitch a line. Lines starting with `!` are comments. */
export function readScala(text: string): ScalaTemperament | ScalaProblem {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !isComment(line));
  const [first] = lines;
  if (first === undefined) return { problem: 'empty' };
  // v3 reads a first line of only digits as the count, for a file with no description.
  const hasDescription = !/^\d+$/.test(first);
  const [countLine = '', ...pitchLines] = lines.slice(hasDescription ? 1 : 0);
  const count = Number(countLine);
  if (!/^\d+$/.test(countLine) || count < 1 || count > MOST_PITCHES) return { problem: 'badCount' };
  const pitches = readPitches(pitchLines, count);
  if ('problem' in pitches) return pitches;
  return { description: hasDescription ? first : '', ...pitches };
}

// A ratio people wrote as a fraction stays one; any other is written in cents, precise enough to read back the same.
function pitchLine(step: TemperamentStep): string {
  return step.ratioText.includes('/') ? step.ratioText : step.cents.toFixed(CENTS_DECIMALS);
}

/** A .scl file of these steps, from the base pitch's 1/1 up to the octave, which the file ends with. */
export function writeScala(fileName: string, description: string, shown: ShownTemperament): string {
  const pitches = [...shown.steps.slice(1), shown.octave].map(pitchLine);
  const lines = [`! ${fileName}`, '!', description, String(pitches.length), '!', ...pitches];
  return `${lines.join('\n')}\n`;
}
