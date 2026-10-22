import { expect, test } from 'vitest';
import type { WheelRing } from '@rbs/plugin-api';
import { layOutWheel } from '../src/pickers/wheel-layout';

// Every letter is 0.6 of the font size wide, so word widths are known in tests.
const measure = (text: string, fontSize: number) => text.length * fontSize * 0.6;

function ringOf(words: string[]): WheelRing {
  return { label: 'ring', wedges: words.map((word) => ({ key: word, word })), picked: undefined };
}

function linesOf(ring: WheelRing): string[][] {
  const [laidOut] = layOutWheel([ring], measure).rings;
  return laidOut?.wedges.map((wedge) => wedge.fit.lines) ?? [];
}

test('short words lie flat on one line at the largest size', () => {
  const [ring] = layOutWheel([ringOf(['do', 're', 'mi'])], measure).rings;
  expect(ring?.wedges.map((wedge) => wedge.fit)).toEqual([
    { lines: ['do'], fontSize: 15, turn: 0 },
    { lines: ['re'], fontSize: 15, turn: 0 },
    { lines: ['mi'], fontSize: 15, turn: 0 },
  ]);
});

test('a ring of short words keeps the smallest depth, so the wheel stays the same size', () => {
  expect(layOutWheel([ringOf(['do', 're', 'mi']), ringOf(['3', '4', '5'])], measure).radius).toBe(
    196,
  );
});

test('two words that are too wide for one line wrap onto two lines, never mid-word', () => {
  const words = ['keys', 'bowed strings', 'plucked strings', 'wind', 'percussion', 'more'];
  const lines = linesOf(ringOf(words));
  expect(lines).toContainEqual(['bowed', 'strings']);
  expect(lines.map((each) => each.join(' '))).toEqual(words);
});

test('every word in a ring has the same font size', () => {
  const [ring] = layOutWheel([ringOf(['red', 'orange', 'yellow', 'green', 'blue'])], measure).rings;
  const sizes = new Set(ring?.wedges.map((wedge) => wedge.fit.fontSize));
  expect(sizes.size).toBe(1);
});

test('a ring grows deeper when its long words need more room', () => {
  const short = layOutWheel([ringOf(['a', 'b', 'c', 'd'])], measure);
  const long = layOutWheel([ringOf(['percussion', 'electronic', 'keys', 'wind'])], measure);
  expect(long.radius).toBeGreaterThan(short.radius);
});

test('a ring too crowded for flat words turns them along the radius, never upside down', () => {
  const names = [...Array(20).keys()].map((index) => `drums.sound-${String(index)}`);
  const [ring] = layOutWheel([ringOf(names)], measure).rings;
  const turns = ring?.wedges.map((wedge) => wedge.fit.turn) ?? [];
  expect(turns.every((turn) => turn !== 0)).toBe(true);
  // A word reads upside down only when turned past a quarter either way.
  expect(turns.every((turn) => Math.cos((turn * Math.PI) / 180) > 0)).toBe(true);
});
