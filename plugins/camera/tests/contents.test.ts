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

test('"every block in 11 §6.3 exists": camera, video and stop camera', () => {
  expect(blocks.map((block) => [block.name, block.shape])).toEqual([
    ['camera', 'value'],
    ['video', 'value'],
    ['stop-camera', 'command'],
  ]);
});

test('every block has an English label and help text', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
  }
});

test('the palette has a colour in colors.ts and an English name', () => {
  expect(main.palettes).toEqual([{ name: 'camera', color: 'camera', icon: 'camera' }]);
  expect(colors).toHaveProperty('camera');
  expect(english.palettes).toHaveProperty('camera');
});
