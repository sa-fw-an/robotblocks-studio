// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { ScoreKey, ScorePart, WrittenNote } from '../../score/services';
import { barStarts } from '../bars';
import { clearSigns } from '../change-room';
import { planCondensedScore } from '../condensed-score';
import { EVEN_TIMELINE, timeX } from '../timeline';
import { CondensedStaff } from '../tools/condensed-staff';
import { WrittenStaff } from '../tools/written-staff';
import { planWrittenStaff } from '../written-staff-plan';
import { drawnPlace } from './drawn-place';

afterEach(cleanup);

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const LABELS = { words: (key: string) => key, threadName: '' };
const ALTERS: Record<string, number> = { '#': 1, b: -1 };

// A chord of names like `C5` or `F#4`; each head's block is its name.
function chord(names: string[], at = 0, extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, 4);
  const pitches = names.map((name) => ({
    step: name.charAt(0),
    alter: ALTERS[name.charAt(1)] ?? 0,
    octave: Number(name.at(-1)),
  }));
  const source = { at, seconds: 0.5, block: 'n1', pitchBlocks: names, drumBlocks: [] };
  return {
    pitches,
    drums: [],
    value,
    dots: 0,
    length: value,
    isTiedToNext: false,
    source,
    ...extra,
  };
}

function partOf(bars: WrittenNote[][]): ScorePart {
  const measures = bars.map((notes) => ({ notes }));
  return { name: '', clef: 'treble', key: C_MAJOR, meter: FOUR_FOUR, measures };
}

function drawStaff(...bars: WrittenNote[][]): void {
  const plan = planWrittenStaff(partOf(bars), 'pitch', 90);
  const barNotes = plan.notes.map((note) => ({ start: note.at, bar: note.bar, room: 0 }));
  const barLines = clearSigns(barStarts(barNotes), plan.notes);
  render(
    <WrittenStaff plan={plan} barLines={barLines} width={600} labels={LABELS} hasTempo={false} />,
  );
}

function headOf(name: string): Element {
  const head = document.querySelector(`[data-block="${name}"]`);
  if (head === null) throw new Error(`${name} is not drawn`);
  return head;
}

// How far a head stands from its note's x, with the move of its whole voice.
function headX(name: string): number {
  const oval = headOf(name).querySelector('ellipse');
  const voiceX = headOf(name).closest('g[transform]')?.getAttribute('transform') ?? '';
  const moved = Number(/translate\((\S+)/.exec(voiceX)?.[1] ?? 0);
  return Number(oval?.getAttribute('cx')) + moved - Number(headOf(name).getAttribute('data-x'));
}

function signX(name: string): number | undefined {
  const sign = headOf(name).querySelector('.live-score-sign');
  if (sign === null) return undefined;
  return drawnPlace(sign).x - Number(headOf(name).getAttribute('data-x'));
}

function dotPlace(name: string) {
  const dot = headOf(name).querySelector('circle');
  return {
    x: Number(dot?.getAttribute('cx')) - timeX(EVEN_TIMELINE, 0),
    y: Number(dot?.getAttribute('cy')),
  };
}

test('of two notes a second apart, the upper one stands right of the stem, up or down', () => {
  drawStaff([chord(['C4', 'D4', 'G4']), chord(['C6', 'D6'], 1)]);

  expect(['C4', 'D4', 'G4', 'C6', 'D6'].map(headX)).toEqual([0, 9, 0, -9, 0]);
});

test('a cluster takes turns either side of the stem', () => {
  drawStaff([chord(['C4', 'D4', 'E4', 'F4'])]);

  expect(['C4', 'D4', 'E4', 'F4'].map(headX)).toEqual([0, 9, 0, 9]);
});

test('C and C sharp in one chord stand side by side, and both show their sign', () => {
  drawStaff([chord(['C4', 'C#4'])]);

  expect(headX('C4')).toBe(0);
  expect(headX('C#4')).toBe(9);
  expect(Math.abs((signX('C4') ?? 0) - (signX('C#4') ?? 0))).toBeGreaterThan(6);
});

test('accidentals too near each other step left, and those an octave apart line up', () => {
  drawStaff([chord(['F#4', 'A#4', 'F#5']), chord(['Gb4', 'C5'], 1)]);

  expect(signX('F#5')).toBe(-11);
  expect(signX('F#4')).toBe(-11);
  expect(signX('A#4')).toBeLessThan(-17);
  expect(signX('Gb4')).toBe(-11);
});

test('the dots of a second stand in one column right of both heads, each in its own space', () => {
  drawStaff([chord(['F4', 'G4'], 0, { dots: 1 })]);

  const [low, high] = [dotPlace('F4'), dotPlace('G4')];
  expect(low.x).toBe(high.x);
  expect(low.x).toBeGreaterThan(9 + 4.5);
  expect(low.y - high.y).toBe(8);
});

test('a tie between two seconds starts and ends clear of their heads', () => {
  drawStaff([chord(['C4', 'D4'], 0, { isTiedToNext: true }), chord(['C4', 'D4'], 1)]);

  const starts = [...document.querySelectorAll('.live-score-tie')].map((tie) =>
    Number(tie.getAttribute('d')?.split(' ')[1]),
  );
  expect(starts).toEqual([timeX(EVEN_TIMELINE, 0) + 15, timeX(EVEN_TIMELINE, 0) + 15]);
});

test('a bar line leaves room for the accidentals of the chord after it', () => {
  drawStaff([chord(['C4'], 0, { length: makeFraction(1, 1) })], [chord(['F#4', 'A#4', 'C#5'], 2)]);

  const line = Number(document.querySelector('.live-score-bar line')?.getAttribute('x1'));
  const signs = ['F#4', 'A#4', 'C#5'].map((name) => timeX(EVEN_TIMELINE, 2) + (signX(name) ?? 0));
  expect(line).toBeLessThan(Math.min(...signs) - 3);
});

// Draws two parts on one staff; the lower is in half notes.
function drawCondensed(upperNames: string[], lowerNames: string[]): void {
  const half = { value: makeFraction(1, 2), length: makeFraction(1, 2) };
  const parts = [chord(upperNames), chord(lowerNames, 0, half)].map((note) => partOf([[note]]));
  const condensed = planCondensedScore(
    parts.map((pitch, index) => ({ thread: index + 1, written: { pitch, tempo: 90 } })),
  );
  if (!condensed.isAvailable || condensed.grand === undefined) throw new Error('no grand staff');
  const { grand } = condensed;
  const labels = { labels: LABELS, labelsOf: () => LABELS };
  render(<CondensedStaff grand={grand} barLines={[]} width={600} {...labels} />);
}

test('in Condensed, a lower voice a second under the upper one stands right of it', () => {
  drawCondensed(['D5'], ['C#5']);

  expect(headX('D5')).toBe(0);
  expect(headX('C#5')).toBe(9);
  expect(9 + (signX('C#5') ?? 0)).toBeLessThan(-7);
});

test('in Condensed, a lower voice stands clear of both heads of a second above it', () => {
  drawCondensed(['C5', 'D5'], ['C#5']);

  expect(['C5', 'D5', 'C#5'].map(headX)).toEqual([0, 9, 18]);
});

test("a note's length line passes behind the chord's stem", () => {
  drawStaff([chord(['C4', 'D4'])]);

  const stem = document.querySelector('.live-score-stem') ?? document.body;
  const lines = [...document.querySelectorAll('.live-score-tail')];
  expect(lines).toHaveLength(2);
  for (const line of lines) {
    expect(line.compareDocumentPosition(stem)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  }
});
