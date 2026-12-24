import { expect, test, vi } from 'vitest';
import type { Answer } from '../planet-request';
import { makeVersionSaves } from '../version-saves';

const loader = (answer: Answer<string>) => vi.fn(() => Promise.resolve(answer));

test('two parts that need the same version at once fetch its save once', async () => {
  const saves = makeVersionSaves();
  const load = loader({ isOk: true, value: 'save' });

  const both = await Promise.all([saves.read('Song:s1', load), saves.read('Song:s1', load)]);

  expect(both).toEqual([
    { isOk: true, value: 'save' },
    { isOk: true, value: 'save' },
  ]);
  expect(load).toHaveBeenCalledTimes(1);
});

test('a save that failed is fetched again', async () => {
  const saves = makeVersionSaves();
  await saves.read('Song:s1', loader({ isOk: false, problem: 'problems.noAnswer' }));

  const load = loader({ isOk: true, value: 'save' });

  expect(await saves.read('Song:s1', load)).toEqual({ isOk: true, value: 'save' });
});

test('only the saves looked at last are kept', async () => {
  const saves = makeVersionSaves();
  const load = loader({ isOk: true, value: 'save' });
  for (const name of ['1', '2', '3', '4', '5', '6', '1', '7']) await saves.read(name, load);
  load.mockClear();

  await saves.read('1', load);
  expect(load).not.toHaveBeenCalled();
  await saves.read('2', load);
  expect(load).toHaveBeenCalledTimes(1);
});
