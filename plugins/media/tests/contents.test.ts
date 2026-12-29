import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

test('every media block exists: the media blocks, with show and costume', () => {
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

test('the file slots choose pictures or sounds added to the project', () => {
  const fileSlots = blocks.flatMap((block) =>
    Object.values(block.slots ?? {}).filter((slot) => slot.type === 'file'),
  );

  expect(fileSlots.map((slot) => slot.options)).toEqual([{ kind: 'image' }, { kind: 'audio' }]);
});

test('main.ts adds one palette, with its colour and icon', () => {
  expect(main.palettes).toEqual([{ name: 'media', color: 'media', icon: 'image', area: 'media' }]);
});
