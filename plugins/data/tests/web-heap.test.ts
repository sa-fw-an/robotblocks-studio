import { expect, test } from 'vitest';
import heap from '../blocks/heap';
import loadHeapFromWeb from '../blocks/load-heap-from-web';
import push from '../blocks/push';
import saveHeapToWeb from '../blocks/save-heap-to-web';
import { FakeFailure, makeFakeCtx, makeFakeRun, runBlock } from './fake-ctx';

test('load heap from web fills the heap from the list the page gives', () => {
  const run = makeFakeRun();
  run.pages['/heap.json'] = '[7, "sol", 3]';
  const ctx = makeFakeCtx(run);

  runBlock(loadHeapFromWeb, ctx, { address: '/heap.json' });

  expect(runBlock(heap, ctx)).toBe('[7,"sol",3]');
});

test('load heap from web stops kindly when the page gives no list', () => {
  const run = makeFakeRun();
  run.pages['/heap.json'] = 'alert(1)';
  const ctx = makeFakeCtx(run);

  expect(() => runBlock(loadHeapFromWeb, ctx, { address: '/heap.json' })).toThrow(
    new FakeFailure('notAHeap'),
  );
});

test('load heap from web stops kindly when the page cannot be read', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  expect(() => runBlock(loadHeapFromWeb, ctx, { address: '/missing.json' })).toThrow(
    new FakeFailure('pageUnread'),
  );
});

test('save heap to web sends the heap as a list', () => {
  const run = makeFakeRun();
  const ctx = makeFakeCtx(run);
  runBlock(push, ctx, { value: 1 });
  runBlock(push, ctx, { value: 'do' });

  runBlock(saveHeapToWeb, ctx, { address: '/answer' });

  expect(run.pages['/answer']).toBe('[1,"do"]');
});
