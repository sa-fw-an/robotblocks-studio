import { defineBlock } from '@rbs/plugin-api';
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

test('a block look has its words and slot names', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'sea.swim')).toMatchObject({
    fullName: 'sea.swim',
    text: { label: 'swim', help: 'Swims ahead.', slots: { far: 'how far' }, mouths: {} },
  });
});

test('a block labels its mouths when it has two, not when it has one', async () => {
  const blocks = [
    ...(SEA_CONTENTS.blocks ?? []),
    defineBlock({
      name: 'dive',
      palette: 'deep',
      shape: 'holder',
      mouths: ['do'],
      run: () => undefined,
    }),
  ];
  const kernel = await startSea({ ...SEA_CONTENTS, blocks });
  const mouthsOf = (name: string) => lookUpBlock(kernel.registry, findText, name)?.text.mouths;

  expect(mouthsOf('sea.if-wet')).toEqual({ then: 'then', else: 'else' });
  expect(mouthsOf('sea.dive')).toEqual({});
});

test('a block takes the colour its palette names, else its palette name', async () => {
  const { registry } = await startSea();
  const bare = await startSea({ ...SEA_CONTENTS, palettes: [] });

  expect(lookUpBlock(registry, findText, 'sea.swim')?.colorName).toBe('sea.waves');
  expect(lookUpBlock(registry, findText, 'sea.depth')?.colorName).toBe('sea.night');
  expect(lookUpBlock(bare.registry, findText, 'sea.depth')?.colorName).toBe('sea.deep');
});

test('a block no plugin adds has no look, so the editor draws a placeholder', async () => {
  const kernel = await startSea();

  expect(lookUpBlock(kernel.registry, findText, 'lake.kit')).toBeUndefined();
});
