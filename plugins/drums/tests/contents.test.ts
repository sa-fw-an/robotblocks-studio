import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import { KIT } from '../kit';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

test('main.ts lists every block file, each under its own file name', () => {
  const blocksFolder = new URL('../blocks', import.meta.url);
  const fileNames = readdirSync(blocksFolder).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('the first release has play-drum, set-drum and play-effect in the Drum palette', () => {
  expect(blocks.map((block) => [block.name, block.shape, block.palette])).toEqual([
    ['play-drum', 'command', 'drum'],
    ['set-drum', 'holder', 'drum'],
    ['play-effect', 'command', 'drum'],
  ]);
});

test('every block has an English label, help text and slot names', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test('every block slot is a drums.drum slot that starts on a kit sound', () => {
  for (const block of blocks) {
    for (const slot of Object.values(block.slots ?? {})) {
      expect(slot.type).toBe('drums.drum');
      expect(KIT.map((sound) => sound.id)).toContain(slot.default);
    }
  }
});

test('a drum played outside a note gets the "belongs inside a note" hint', () => {
  const playBlocks = blocks.filter((block) => block.name !== 'set-drum');

  for (const block of playBlocks) expect(block.belongsInside).toEqual(['music.note']);
});

test('the palette has a colour in colors.ts and an English name', () => {
  expect(main.palettes).toEqual([{ name: 'drum', color: 'drum' }]);
  expect(main.colors).toBe(colors);
  expect(colors).toHaveProperty('drum');
  expect(english.palettes).toHaveProperty('drum');
});

test('every kit sound has English words for the picker', () => {
  for (const sound of KIT) expect(english.sounds).toHaveProperty([sound.id]);
  expect(Object.keys(english.sounds)).toHaveLength(KIT.length);
});
