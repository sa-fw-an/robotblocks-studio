import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

test('every camera block exists: camera, video and stop camera', () => {
  expect(blocks.map((block) => [block.name, block.shape])).toEqual([
    ['camera', 'value'],
    ['video', 'value'],
    ['stop-camera', 'command'],
  ]);
});
