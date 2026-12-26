import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import type { PlayedSoFar } from '../../music/services';
import changeValue from '../blocks/change-value';
import forward from '../blocks/forward';
import getValue from '../blocks/get-value';
import setColor from '../blocks/set-color';
import setValue from '../blocks/set-value';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { linesOn } from './fake-stage';

function startThread() {
  const run = makeFakeRun();
  return { run, thread: makeFakeThread(run) };
}

test('turtle value gives where the turtle is and how its pen draws, by key', () => {
  const { thread } = startThread();
  runBlock(forward, thread, { steps: 30 });
  runBlock(setColor, thread, { color: { hue: 40, shade: 20, grey: 60 } });

  const keys = ['x', 'y', 'heading', 'color', 'shade', 'grey', 'pen-size', 'font'];

  expect(keys.map((key) => runBlock(getValue, thread, { key }))).toEqual([
    0,
    30,
    0,
    40,
    20,
    60,
    5,
    'sans-serif',
  ]);
});

test('set turtle value x moves the turtle and draws, like set xy', () => {
  const { run, thread } = startThread();

  runBlock(setValue, thread, { key: 'x', value: 50 });

  expect(runBlock(getValue, thread, { key: 'x' })).toBe(50);
  expect(linesOn(run.stage)).toHaveLength(1);
  expect(thread.sent[0]).toMatchObject({ data: { kind: 'setXY', x: 50, y: 0 } });
});

test('set turtle value reads number text and keeps shade, grey and pen size in range', () => {
  const { thread } = startThread();

  runBlock(setValue, thread, { key: 'heading', value: '90' });
  runBlock(setValue, thread, { key: 'shade', value: 150 });
  runBlock(setValue, thread, { key: 'grey', value: -5 });
  runBlock(setValue, thread, { key: 'pen-size', value: -1 });

  const read = (key: string) => runBlock(getValue, thread, { key });
  expect(['heading', 'shade', 'grey', 'pen-size'].map(read)).toEqual([90, 100, 0, 0]);
});

test('set turtle value colour takes a hue number, and font takes text', () => {
  const { thread } = startThread();

  runBlock(setValue, thread, { key: 'color', value: 70 });
  runBlock(setValue, thread, { key: 'font', value: 'serif' });

  expect(runBlock(getValue, thread, { key: 'color' })).toBe(70);
  expect(runBlock(getValue, thread, { key: 'font' })).toBe('serif');
});

test('set turtle value fails kindly on a value its key cannot use', () => {
  const { thread } = startThread();

  expect(() => runBlock(setValue, thread, { key: 'x', value: 'far' })).toThrow(
    new FakeFailure('needsNumber', { value: 'far' }),
  );
  expect(() => runBlock(setValue, thread, { key: 'font', value: '' })).toThrow(
    new FakeFailure('empty'),
  );
});

test('a key plugged in that is no turtle key fails kindly', () => {
  const { thread } = startThread();

  expect(() => runBlock(getValue, thread, { key: 'size' })).toThrow(
    new FakeFailure('notTurtleKey', { key: 'size' }),
  );
  expect(() => runBlock(setValue, thread, { key: 'note-value', value: 1 })).toThrow(
    new FakeFailure('notTurtleKey', { key: 'note-value' }),
  );
});

test('the music keys read what this thread has played, from music', () => {
  const { thread } = startThread();
  const played: PlayedSoFar = {
    pitchNumber: 7,
    wholeNotesPlayed: makeFraction(3, 4),
    noteValue: makeFraction(1, 8),
  };
  const askedThreads: number[] = [];
  const music = {
    readPlayed(_ctx: unknown, asked: number) {
      askedThreads.push(asked);
      return played;
    },
  };
  thread.ctx = { ...thread.ctx, service: () => music as never };

  const keys = ['pitch-number', 'notes-played', 'note-value'];

  expect(keys.map((key) => runBlock(getValue, thread, { key }))).toEqual([
    7,
    played.wholeNotesPlayed,
    played.noteValue,
  ]);
  expect(askedThreads).toEqual([1, 1, 1]);
});

test('a music key fails kindly when music is off', () => {
  const { thread } = startThread();
  thread.ctx = { ...thread.ctx, service: () => undefined as never };

  expect(() => runBlock(getValue, thread, { key: 'pitch-number' })).toThrow(
    new FakeFailure('needsPlugin', { plugin: 'music' }),
  );
});

test('change turtle value adds to a value, and takes away with a minus number', () => {
  const { thread } = startThread();

  runBlock(changeValue, thread, { key: 'pen-size', by: 3 });
  runBlock(changeValue, thread, { key: 'heading', by: 90 });
  runBlock(changeValue, thread, { key: 'heading', by: -30 });
  runBlock(changeValue, thread, { key: 'shade', by: 80 });

  const read = (key: string) => runBlock(getValue, thread, { key });
  expect(['pen-size', 'heading', 'shade'].map(read)).toEqual([8, 60, 100]);
});

test('change turtle value on y moves the turtle and draws, from where it is', () => {
  const { run, thread } = startThread();
  runBlock(forward, thread, { steps: 30 });

  runBlock(changeValue, thread, { key: 'y', by: 20 });

  expect(runBlock(getValue, thread, { key: 'y' })).toBe(50);
  expect(linesOn(run.stage)).toHaveLength(2);
});

test('change turtle value on the colour changes the hue, as set colour does', () => {
  const { thread } = startThread();
  runBlock(setValue, thread, { key: 'color', value: 40 });

  runBlock(changeValue, thread, { key: 'color', by: 10 });

  expect(runBlock(getValue, thread, { key: 'color' })).toBe(50);
});

test('change turtle value fails kindly on a key that holds no number', () => {
  const { thread } = startThread();

  expect(() => runBlock(changeValue, thread, { key: 'font', by: 1 })).toThrow(
    new FakeFailure('notTurtleKey', { key: 'font' }),
  );
});
