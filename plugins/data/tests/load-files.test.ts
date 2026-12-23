import { expect, test } from 'vitest';
import type { ProjectAsset } from '@rbs/plugin-api';
import { FakeFailure, runBlockToEnd } from '../../../base/kernel/tests/run-block';
import get from '../blocks/get';
import heap from '../blocks/heap';
import loadDictionary from '../blocks/load-dictionary';
import loadHeap from '../blocks/load-heap';
import contents from '../main';
import type { DataService } from '../services';
import { makeFakeCtx, makeFakeRun } from './fake-ctx';
import { startData } from './start-data';

const HEAP_FILE: ProjectAsset = {
  id: 'a1',
  name: 'heap.json',
  type: 'application/json',
  size: 9,
  hash: 'h1',
  file: 'assets/a1.json',
};
const TEXT_FILE: ProjectAsset = { ...HEAP_FILE, id: 'a2', name: 'notes.txt', type: 'text/plain' };
const PICTURE: ProjectAsset = { ...HEAP_FILE, id: 'a3', name: 'cat.png', type: 'image/png' };

async function preparedService(files: Parameters<typeof startData>[1]): Promise<DataService> {
  const kernel = await startData(false, files);
  const api = kernel.apiFor('data');
  await contents.run?.prepare?.(api, { isHeadless: false });
  return api.services.get<DataService>('data');
}

test('before Play, the JSON and text files in file slots are read, so blocks can load them', async () => {
  const service = await preparedService([
    { asset: HEAP_FILE, text: '[1, 2]' },
    { asset: TEXT_FILE, text: '{"a": 1}' },
  ]);

  expect(service.readFile({ asset: 'a1' })).toBe('[1, 2]');
  expect(service.readFile({ asset: 'a2' })).toBe('{"a": 1}');
});

test('a picture, a file this browser lacks, or no file chosen reads as no text', async () => {
  const service = await preparedService([
    { asset: PICTURE, text: '[1]' },
    { asset: HEAP_FILE, text: undefined },
  ]);

  expect(service.readFile({ asset: 'a3' })).toBeUndefined();
  expect(service.readFile({ asset: 'a1' })).toBeUndefined();
  expect(service.readFile({ asset: '' })).toBeUndefined();
});

test('load heap fills the heap from the list in the file', () => {
  const ctx = makeFakeCtx(makeFakeRun({ a1: '[7, "sol", 3]' }));

  runBlockToEnd(loadHeap, ctx, { file: { asset: 'a1' } });

  expect(runBlockToEnd(heap, ctx)).toBe('[7,"sol",3]');
});

test('load heap with no file to read stops with "missing file"', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  expect(() => runBlockToEnd(loadHeap, ctx, { file: { asset: 'a1' } })).toThrow(
    new FakeFailure('missingFile'),
  );
});

test('load heap from a file that holds no list stops kindly', () => {
  const ctx = makeFakeCtx(makeFakeRun({ a1: '{"a": 1}' }));

  expect(() => runBlockToEnd(loadHeap, ctx, { file: { asset: 'a1' } })).toThrow(
    new FakeFailure('notAHeap'),
  );
});

test('load dictionary fills the named dictionary from the object in the file', () => {
  const ctx = makeFakeCtx(makeFakeRun({ a2: '{"pitch": "sol", "octave": 4}' }));

  runBlockToEnd(loadDictionary, ctx, { name: 'card', file: { asset: 'a2' } });

  expect(runBlockToEnd(get, ctx, { name: 'card', key: 'octave' })).toBe(4);
});
