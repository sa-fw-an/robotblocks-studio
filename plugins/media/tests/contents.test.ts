import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('../blocks', import.meta.url)).map((file) =>
    file.slice(0, -3),
  );

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('"every block in 11 §6.3 exists": the media blocks, with v3’s show and avatar', () => {
  expect(blocks.map((block) => [block.name, block.shape])).toEqual([
    ['image', 'value'],
    ['show', 'command'],
    ['costume', 'command'],
    ['clear-media', 'command'],
    ['speak', 'command'],
    ['play-sound-file', 'command'],
    ['stop-sound-file', 'command'],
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

test('every error a block can stop with has English words', () => {
  for (const code of ['missingFile', 'notAPicture', 'noSound']) {
    expect(english.errors).toHaveProperty(code);
  }
});

test('the file slots choose pictures or sounds added to the project', () => {
  const fileSlots = blocks.flatMap((block) =>
    Object.values(block.slots ?? {}).filter((slot) => slot.type === 'file'),
  );

  expect(fileSlots.map((slot) => slot.options)).toEqual([{ kind: 'image' }, { kind: 'audio' }]);
});

test('the palette has a colour in colors.ts and an English name, and pictures are a value type', () => {
  expect(main.palettes).toEqual([{ name: 'media', color: 'media', icon: 'image' }]);
  expect(colors).toHaveProperty('media');
  expect(english.palettes).toHaveProperty('media');
  expect(main.valueTypes?.map((type) => type.name)).toEqual(['picture']);
});
