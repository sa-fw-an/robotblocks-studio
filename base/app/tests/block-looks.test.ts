import { expect, test } from 'vitest';
import { lookUpBlock, makeFindText } from '../src/index';
import { SEA_CONTENTS, startSea } from './test-base';

const ENGLISH = {
  sea: {
    swim: { label: 'swim', help: 'Swims ahead.', slots: { far: 'how far' } },
    'if-wet': { label: 'if wet', help: 'Checks.', mouths: { then: 'then', else: 'else' } },
  },
};
const findText = makeFindText({}, ENGLISH);

test('a block look has its words, slot names and its palette colour name', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'sea.swim')).toMatchObject({
    fullName: 'sea.swim',
    text: { label: 'swim', help: 'Swims ahead.', slots: { far: 'how far' }, mouths: {} },
    colorName: 'sea.waves',
  });
});

test('a block with two mouths has a label for each mouth', async () => {
  const kernel = await startSea();

  const look = lookUpBlock(kernel.registry, findText, 'sea.if-wet');

  expect(look?.text.mouths).toEqual({ then: 'then', else: 'else' });
});

test('a block with one mouth shows no mouth label', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'sea.start')?.text.mouths).toEqual({});
});

test('a block takes the colour name its palette names', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'sea.depth')?.colorName).toBe('sea.night');
});

test('a block in a palette its plugin does not list takes the palette name as colour name', async () => {
  const kernel = await startSea({ ...SEA_CONTENTS, palettes: [] });

  expect(lookUpBlock(kernel.registry, findText, 'sea.depth')?.colorName).toBe('sea.deep');
});

test('a block no plugin adds has no look, so the editor draws a placeholder', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'lake.kit')).toBeUndefined();
});
