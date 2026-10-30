import { expect, test } from 'vitest';
import { readScala, writeScala } from '../scala-file';
import type { TemperamentStep } from '../temperament-steps';

const JUST_FIVE = `! just-five.scl
!
Five notes of just intonation
 5
!
 9/8
 5/4   a pure major third
 3/2
 5/3
2/1
`;

function stepOf(ratioText: string, ratio: number): TemperamentStep {
  return { ratio, ratioText, cents: 1200 * Math.log2(ratio) };
}

test('a .scl file reads its description and its pitches, leaving out comments and notes after a pitch', () => {
  const read = readScala(JUST_FIVE);

  expect(read).toEqual({
    description: 'Five notes of just intonation',
    ratios: ['1/1', '9/8', '5/4', '3/2', '5/3'],
    octave: '2/1',
  });
});

test('a pitch in cents reads as its ratio, and a whole number like 2 reads as 2/1', () => {
  const read = readScala('Two steps\n2\n700.0\n2\n');

  expect(read).toEqual({ description: 'Two steps', ratios: ['1/1', '1.498307'], octave: '2/1' });
});

test('steps written to a .scl file read back the same: ratio lines as ratios, others as cents', () => {
  const steps = [stepOf('1/1', 1), stepOf('1.059463', 1.059463), stepOf('9/8', 9 / 8)];

  const text = writeScala('mine.scl', 'My tuning', { steps, octave: stepOf('2/1', 2) });

  expect(text).toBe('! mine.scl\n!\nMy tuning\n3\n!\n99.999846\n9/8\n2/1\n');
  expect(readScala(text)).toEqual({
    description: 'My tuning',
    ratios: ['1/1', '1.059463', '9/8'],
    octave: '2/1',
  });
});

test('a scale that repeats at 3/1 is saved ending with 3/1, and reads back with that octave', () => {
  const steps = [stepOf('1/1', 1), stepOf('5/3', 5 / 3), stepOf('5/2', 5 / 2)];

  const text = writeScala('tritave.scl', 'Tritave', { steps, octave: stepOf('3/1', 3) });

  expect(text).toBe('! tritave.scl\n!\nTritave\n3\n!\n5/3\n5/2\n3/1\n');
  expect(readScala(text)).toEqual({
    description: 'Tritave',
    ratios: ['1/1', '5/3', '5/2'],
    octave: '3/1',
  });
});

test('the last pitch is the octave whatever it is: a whole number, or cents', () => {
  expect(readScala('Tritave\n2\n5/3\n3\n')).toMatchObject({ octave: '3/1' });
  expect(readScala('Stretched\n2\n700.0\n1210.0\n')).toMatchObject({ octave: '2.011586' });
});

test('a file that is not a .scl file gives a clear problem, never a broken temperament', () => {
  expect(readScala('! only comments\n')).toEqual({ problem: 'empty' });
  expect(readScala('Name\nlots\n')).toEqual({ problem: 'badCount' });
  expect(readScala('Name\n2\n9/8\n')).toEqual({
    problem: 'wrongCount',
    params: { expected: '2', found: '1' },
  });
  expect(readScala('Name\n2\nhello\n2/1\n')).toEqual({
    problem: 'badPitch',
    params: { line: 'hello' },
  });
});

test('pitches must rise', () => {
  expect(readScala('Name\n3\n5/4\n9/8\n2/1\n')).toEqual({ problem: 'notRising' });
});
