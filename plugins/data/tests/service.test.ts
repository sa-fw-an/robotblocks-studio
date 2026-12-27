// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { runBlockToEnd } from '../../../base/kernel/tests/run-block';
import push from '../blocks/push';
import type { DataService } from '../services';
import { makeFakeCtx, makeFakeRun } from './fake-ctx';
import { startData } from './start-data';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function findDataService(isRendering = false): Promise<DataService> {
  const kernel = await startData(isRendering);
  return kernel.apiFor('data').services.get<DataService>('data');
}

test("the data service reads another stack's heap, counting from 1", async () => {
  const service = await findDataService();
  const run = makeFakeRun();
  runBlockToEnd(push, makeFakeCtx(run, 'yertle'), { value: 'sol' });

  expect(service.readHeapEntry(makeFakeCtx(run, 'other'), 'yertle', 1)).toBe('sol');
});

test('saving a file in a headless render, like an export, downloads nothing', async () => {
  const service = await findDataService(true);
  const makeAddress = vi.spyOn(URL, 'createObjectURL');

  service.saveFile('heap.json', '[1]');

  expect(makeAddress).not.toHaveBeenCalled();
});

test('a saved file keeps its address a while after the click, so the download can start', async () => {
  const service = await findDataService();
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);

  service.saveFile('heap.json', '[1]');
  expect(revoke).not.toHaveBeenCalled();

  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith('blob:test');
});

test('a run on its way to a later block saves no file and sends nothing', async () => {
  const kernel = await startData(false);
  const api = kernel.apiFor('data');
  vi.spyOn(api.time, 'isSkipped').mockReturnValue(true);
  const makeAddress = vi.spyOn(URL, 'createObjectURL');
  const service = api.services.get<DataService>('data');

  service.saveFile('heap.json', '[1]');

  expect(makeAddress).not.toHaveBeenCalled();
  expect(service.sendToWebPage('/answer', '[1]')).toEqual({ isDone: true });
});
