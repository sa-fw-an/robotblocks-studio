import { expect, test } from 'vitest';
import { listPalettes, makeFindText } from '../src/index';
import { startSea } from './test-base';

const findText = makeFindText({}, { sea: { title: 'Sea', palettes: { waves: 'Waves' } } });

test('palettes are grouped under their plugin title, in the order the plugin lists them', async () => {
  const kernel = await startSea();

  const groups = listPalettes(kernel, findText);

  expect(groups.map((group) => group.title)).toEqual(['Sea']);
  expect(groups[0]?.palettes.map((palette) => palette.fullName)).toEqual(['sea.waves', 'sea.deep']);
});

test('a palette shows its words, colour name and blocks in the order the plugin lists them', async () => {
  const kernel = await startSea();

  expect(listPalettes(kernel, findText)[0]?.palettes[0]).toEqual({
    fullName: 'sea.waves',
    title: 'Waves',
    colorName: 'sea.waves',
    blocks: ['sea.start', 'sea.swim', 'sea.if-wet'],
  });
});

test('"Empty palettes": a palette with no blocks isn\'t shown', async () => {
  const kernel = await startSea();

  const names = listPalettes(kernel, findText).flatMap((group) => group.palettes);

  expect(names.map((palette) => palette.fullName)).not.toContain('sea.empty');
});

test('a plugin with no palettes adds no group', async () => {
  const kernel = await startSea({});

  expect(listPalettes(kernel, findText)).toEqual([]);
});
