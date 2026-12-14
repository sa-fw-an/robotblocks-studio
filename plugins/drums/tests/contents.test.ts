import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import { KIT } from '../kit';
import playNoise from '../blocks/play-noise';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

test('main.ts lists every block file, each under its own file name', () => {
  const blocksFolder = new URL('../blocks', import.meta.url);
  const fileNames = readdirSync(blocksFolder).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('the Drum palette has the first-release blocks, the drum value, then play-noise, set-drum-volume and map-pitch-to-drum', () => {
  expect(blocks.map((block) => [block.name, block.shape, block.palette])).toEqual([
    ['play-drum', 'command', 'drum'],
    ['fixed-drum', 'value', 'drum'],
    ['set-drum', 'holder', 'drum'],
    ['play-effect', 'command', 'drum'],
    ['play-noise', 'command', 'drum'],
    ['set-drum-volume', 'command', 'drum'],
    ['map-pitch-to-drum', 'holder', 'drum'],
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

test('every drums.drum slot starts on a kit sound', () => {
  const slots = blocks.flatMap((block) => Object.values(block.slots ?? {}));
  const drumSlots = slots.filter((slot) => slot.type === 'drums.drum');

  expect(drumSlots).toHaveLength(6);
  for (const slot of drumSlots) expect(KIT.map((sound) => sound.id)).toContain(slot.default);
});

test('play-noise offers white, pink and brown noise, each with English words', () => {
  const options = ['white-noise', 'pink-noise', 'brown-noise'];

  expect(playNoise.slots?.noise).toMatchObject({
    type: 'dropdown',
    default: 'white-noise',
    options,
  });
  expect(Object.keys(english['play-noise'].options)).toEqual(options);
});

test('a drum played outside a note gets the "belongs inside a note" hint', () => {
  const playBlocks = blocks.filter((block) => block.name.startsWith('play-'));

  for (const block of playBlocks) expect(block.belongsInside).toEqual(['music.note']);
});

test('the palette has a colour in colors.ts and an English name', () => {
  expect(main.palettes).toEqual([{ name: 'drum', color: 'drum', icon: 'cylinder' }]);
  expect(main.colors).toBe(colors);
  expect(colors).toHaveProperty('drum');
  expect(english.palettes).toHaveProperty('drum');
});

test('every kit sound has English words for the picker', () => {
  for (const sound of KIT) expect(english.sounds).toHaveProperty([sound.id]);
  expect(Object.keys(english.sounds)).toHaveLength(KIT.length);
});
