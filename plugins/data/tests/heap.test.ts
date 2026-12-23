import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure, runBlockToEnd } from '../../../base/kernel/tests/run-block';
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
import { makeFakeCtx, makeFakeRun } from './fake-ctx';

function ctxWithHeap(...values: (number | string)[]) {
  const run = makeFakeRun();
  const ctx = makeFakeCtx(run);
  for (const value of values) runBlockToEnd(push, ctx, { value });
  return { run, ctx };
}

test('a thread started for another home stack uses that stack heap', () => {
  const run = makeFakeRun();
  const owner = makeFakeCtx(run, 's1');
  const listener = {
    ...makeFakeCtx(run, 'h1'),
    thread: { id: 2, name: '', stack: 'h1', home: 's1' },
  };
  runBlockToEnd(push, owner, { value: 7 });

  expect(runBlockToEnd(pop, listener)).toBe(7);
});

test('push puts values on top, and pop takes the top one off first', () => {
  const { ctx } = ctxWithHeap(1, 'do');

  expect(runBlockToEnd(pop, ctx)).toBe('do');
  expect(runBlockToEnd(pop, ctx)).toBe(1);
});

test('pop on an empty heap gives 0', () => {
  const { ctx } = ctxWithHeap();

  expect(runBlockToEnd(pop, ctx)).toBe(0);
});

test('each stack has its own heap', () => {
  const run = makeFakeRun();
  runBlockToEnd(push, makeFakeCtx(run, 's1'), { value: 5 });

  expect(runBlockToEnd(length, makeFakeCtx(run, 's2'))).toBe(0);
});

test('index heap counts from 1, and -1 is the last value', () => {
  const { ctx } = ctxWithHeap(10, 20, 30);

  expect(runBlockToEnd(index, ctx, { index: 1 })).toBe(10);
  expect(runBlockToEnd(index, ctx, { index: -1 })).toBe(30);
});

test('index heap past the end fills the gap with 0', () => {
  const { ctx } = ctxWithHeap(10);

  expect(runBlockToEnd(index, ctx, { index: 3 })).toBe(0);
  expect(runBlockToEnd(length, ctx)).toBe(3);
});

test('set heap entry puts a value at a place, filling any gap with 0', () => {
  const { ctx } = ctxWithHeap(10);

  runBlockToEnd(setEntry, ctx, { index: 3, value: 'mi' });

  expect(runBlockToEnd(heap, ctx)).toBe('[10,0,"mi"]');
});

test('set heap entry keeps the place from 1 to 1,000', () => {
  const { ctx } = ctxWithHeap();

  runBlockToEnd(setEntry, ctx, { index: 0, value: 7 });
  runBlockToEnd(setEntry, ctx, { index: 5000, value: 8 });

  expect(runBlockToEnd(index, ctx, { index: 1 })).toBe(7);
  expect(runBlockToEnd(length, ctx)).toBe(1000);
});

test('heap length counts the values, and heap empty? is yes only for no values', () => {
  const { ctx } = ctxWithHeap(1, 2);

  expect(runBlockToEnd(length, ctx)).toBe(2);
  expect(runBlockToEnd(isEmpty, ctx)).toBe(false);
  runBlockToEnd(empty, ctx);
  expect(runBlockToEnd(isEmpty, ctx)).toBe(true);
});

test('reverse heap turns the heap upside down', () => {
  const { ctx } = ctxWithHeap(1, 2, 3);

  runBlockToEnd(reverse, ctx);

  expect(runBlockToEnd(heap, ctx)).toBe('[3,2,1]');
});

test('the heap block writes fractions as numbers: 3 and 1/2 are [3,0.5]', () => {
  const { ctx } = ctxWithHeap();
  runBlockToEnd(push, ctx, { value: makeFraction(3, 1) });
  runBlockToEnd(push, ctx, { value: makeFraction(1, 2) });

  expect(runBlockToEnd(heap, ctx)).toBe('[3,0.5]');
});

test('show heap prints the whole heap', () => {
  const { run, ctx } = ctxWithHeap(1, 2);

  runBlockToEnd(showHeap, ctx);

  expect(run.printed).toEqual(['[1,2]']);
});

test('save heap saves the heap as JSON under the file name', () => {
  const { run, ctx } = ctxWithHeap(1, 2);

  runBlockToEnd(saveHeap, ctx, { file: 'notes.json' });

  expect(run.saved).toEqual([{ fileName: 'notes.json', text: '[1,2]' }]);
});

test('set heap fills the heap from a list in brackets', () => {
  const { ctx } = ctxWithHeap(9);

  runBlockToEnd(setHeap, ctx, { heap: '[1, "sol", true, [2]]' });

  expect(runBlockToEnd(heap, ctx)).toBe('[1,"sol",true,"[2]"]');
});

test('set heap fails kindly when the text is not a list', () => {
  const { ctx } = ctxWithHeap(9);

  expect(() => runBlockToEnd(setHeap, ctx, { heap: '{"a": 1}' })).toThrow(
    new FakeFailure('notAHeap'),
  );
  expect(() => runBlockToEnd(setHeap, ctx, { heap: '[1, 2' })).toThrow(new FakeFailure('notAHeap'));
  expect(runBlockToEnd(heap, ctx)).toBe('[9]');
});
