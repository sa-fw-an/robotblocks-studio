import { expect, test, vi } from 'vitest';
import push from '../blocks/push';
import type { DataService } from '../services';
import { makeFakeCtx, makeFakeRun, runBlock } from './fake-ctx';
import { startData } from './start-data';

async function findDataService(isRendering = false): Promise<DataService> {
  const kernel = await startData(isRendering);
  return kernel.apiFor('data').services.get<DataService>('data');
}

test("the data service reads another stack's heap, counting from 1, as v3's turtle index heap", async () => {
  const service = await findDataService();
  const run = makeFakeRun();
  runBlock(push, makeFakeCtx(run, 'yertle'), { value: 'sol' });

  expect(service.readHeapEntry(makeFakeCtx(run, 'other'), 'yertle', 1)).toBe('sol');
});

test('saving a file in a headless render, like an export, downloads nothing', async () => {
  const service = await findDataService(true);
  const makeAddress = vi.spyOn(URL, 'createObjectURL');

  service.saveFile('heap.json', '[1]');

  expect(makeAddress).not.toHaveBeenCalled();
});
