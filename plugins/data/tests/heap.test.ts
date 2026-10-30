import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import empty from '../blocks/empty';
import heap from '../blocks/heap';
import index from '../blocks/index';
import isEmpty from '../blocks/is-empty';
import length from '../blocks/length';
import pop from '../blocks/pop';
import push from '../blocks/push';
import reverse from '../blocks/reverse';
import saveHeap from '../blocks/save-heap';
import setEntry from '../blocks/set-entry';
import setHeap from '../blocks/set-heap';
import showHeap from '../blocks/show-heap';
import { FakeFailure, makeFakeCtx, makeFakeRun, runBlock } from './fake-ctx';

function ctxWithHeap(...values: (number | string)[]) {
  const run = makeFakeRun();
  const ctx = makeFakeCtx(run);
  for (const value of values) runBlock(push, ctx, { value });
  return { run, ctx };
}

test('a thread started for another home stack uses that stack heap, as v3 listen uses its turtle heap', () => {
  const run = makeFakeRun();
  const owner = makeFakeCtx(run, 's1');
  const listener = {
    ...makeFakeCtx(run, 'h1'),
    thread: { id: 2, name: '', stack: 'h1', home: 's1' },
  };
  runBlock(push, owner, { value: 7 });

  expect(runBlock(pop, listener)).toBe(7);
});

test('push puts values on top, and pop takes the top one off first', () => {
  const { ctx } = ctxWithHeap(1, 'do');

  expect(runBlock(pop, ctx)).toBe('do');
  expect(runBlock(pop, ctx)).toBe(1);
});

test('pop on an empty heap gives 0, as in v3', () => {
  const { ctx } = ctxWithHeap();

  expect(runBlock(pop, ctx)).toBe(0);
});

test('each stack has its own heap', () => {
  const run = makeFakeRun();
  runBlock(push, makeFakeCtx(run, 's1'), { value: 5 });

  expect(runBlock(length, makeFakeCtx(run, 's2'))).toBe(0);
});

test('index heap counts from 1, and -1 is the last value', () => {
  const { ctx } = ctxWithHeap(10, 20, 30);

  expect(runBlock(index, ctx, { index: 1 })).toBe(10);
  expect(runBlock(index, ctx, { index: -1 })).toBe(30);
});

test('index heap past the end fills the gap with 0, as in v3', () => {
  const { ctx } = ctxWithHeap(10);

  expect(runBlock(index, ctx, { index: 3 })).toBe(0);
  expect(runBlock(length, ctx)).toBe(3);
});

test('set heap entry puts a value at a place, filling any gap with 0', () => {
  const { ctx } = ctxWithHeap(10);

  runBlock(setEntry, ctx, { index: 3, value: 'mi' });

  expect(runBlock(heap, ctx)).toBe('[10,0,"mi"]');
});

test('set heap entry keeps the place from 1 to 1,000, as in v3', () => {
  const { ctx } = ctxWithHeap();

  runBlock(setEntry, ctx, { index: 0, value: 7 });
  runBlock(setEntry, ctx, { index: 5000, value: 8 });

  expect(runBlock(index, ctx, { index: 1 })).toBe(7);
  expect(runBlock(length, ctx)).toBe(1000);
});

test('heap length counts the values, and heap empty? is yes only for no values', () => {
  const { ctx } = ctxWithHeap(1, 2);

  expect(runBlock(length, ctx)).toBe(2);
  expect(runBlock(isEmpty, ctx)).toBe(false);
  runBlock(empty, ctx);
  expect(runBlock(isEmpty, ctx)).toBe(true);
});

test('reverse heap turns the heap upside down', () => {
  const { ctx } = ctxWithHeap(1, 2, 3);

  runBlock(reverse, ctx);

  expect(runBlock(heap, ctx)).toBe('[3,2,1]');
});

test('the heap block writes fractions as numbers, as v3 does: 3 and 1/2 are [3,0.5]', () => {
  const { ctx } = ctxWithHeap();
  runBlock(push, ctx, { value: makeFraction(3, 1) });
  runBlock(push, ctx, { value: makeFraction(1, 2) });

  expect(runBlock(heap, ctx)).toBe('[3,0.5]');
});

test('show heap prints the whole heap', () => {
  const { run, ctx } = ctxWithHeap(1, 2);

  runBlock(showHeap, ctx);

  expect(run.printed).toEqual(['[1,2]']);
});

test('save heap saves the heap as JSON under the file name', () => {
  const { run, ctx } = ctxWithHeap(1, 2);

  runBlock(saveHeap, ctx, { file: 'notes.json' });

  expect(run.saved).toEqual([{ fileName: 'notes.json', text: '[1,2]' }]);
});

test('set heap fills the heap from a list in brackets', () => {
  const { ctx } = ctxWithHeap(9);

  runBlock(setHeap, ctx, { heap: '[1, "sol", true, [2]]' });

  expect(runBlock(heap, ctx)).toBe('[1,"sol",true,"[2]"]');
});

test('set heap fails kindly when the text is not a list', () => {
  const { ctx } = ctxWithHeap(9);

  expect(() => runBlock(setHeap, ctx, { heap: '{"a": 1}' })).toThrow(new FakeFailure('notAHeap'));
  expect(() => runBlock(setHeap, ctx, { heap: '[1, 2' })).toThrow(new FakeFailure('notAHeap'));
  expect(runBlock(heap, ctx)).toBe('[9]');
});
