import { expect, test } from 'vitest';
import { listPalettes, makeFindText } from '../src/index';
import { startSea } from './test-base';

const SHOW_ALL = () => true;
const findText = makeFindText({}, { sea: { title: 'Sea', palettes: { waves: 'Waves' } } });

test('palettes are grouped under their plugin title, in the order the plugin lists them', async () => {
  const kernel = await startSea();

  const groups = listPalettes(kernel, findText, SHOW_ALL);

  expect(groups.map((group) => group.title)).toEqual(['Sea']);
  expect(groups[0]?.palettes.map((palette) => palette.fullName)).toEqual(['sea.waves', 'sea.deep']);
});

test('a palette shows its words, colour name and blocks in the order the plugin lists them', async () => {
  const kernel = await startSea();

  expect(listPalettes(kernel, findText, SHOW_ALL)[0]?.palettes[0]).toEqual({
    fullName: 'sea.waves',
    title: 'Waves',
    colorName: 'sea.waves',
    entries: [
      { kind: 'block', fullName: 'sea.start' },
      { kind: 'block', fullName: 'sea.swim' },
      { kind: 'block', fullName: 'sea.if-wet' },
    ],
  });
});

test('"Empty palettes": a palette with no blocks isn\'t shown', async () => {
  const kernel = await startSea();

  const names = listPalettes(kernel, findText, SHOW_ALL).flatMap((group) => group.palettes);

  expect(names.map((palette) => palette.fullName)).not.toContain('sea.empty');
});

test('a plugin with no palettes adds no group', async () => {
  const kernel = await startSea({});

  expect(listPalettes(kernel, findText, SHOW_ALL)).toEqual([]);
});

test('a block the preset hides is left off its palette (03 §10.2)', async () => {
  const kernel = await startSea();

  const groups = listPalettes(kernel, findText, (fullName) => fullName !== 'sea.swim');

  const entries = groups[0]?.palettes[0]?.entries ?? [];
  expect(entries.map((entry) => entry.fullName)).toEqual(['sea.start', 'sea.if-wet']);
});

test("A palette whose blocks are all hidden isn't shown (03 §10.2)", async () => {
  const kernel = await startSea();

  const groups = listPalettes(kernel, findText, () => false);

  expect(groups).toEqual([]);
});
