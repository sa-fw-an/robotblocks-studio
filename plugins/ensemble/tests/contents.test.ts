import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

// The released block names. Released names never change, so this list only grows.
const ENSEMBLE_BLOCKS = [
  'name',
  'set-name',
  'thread-count',
  'nth-thread',
  'thread-exists',
  'as-thread',
  'new-thread',
  'start-thread',
  'stop-thread',
  'sync',
  'thread-x',
  'thread-y',
  'thread-heading',
  'thread-color',
  'set-thread-xy',
  'set-thread-color',
  'thread-heap',
  'thread-pitch',
  'thread-notes-played',
  'thread-note-value',
];

function namesIn(palette: string): string[] {
  return blocks.filter((block) => block.palette === palette).map((block) => block.name);
}

test('every ensemble block exists, in its palette, by its exact name', () => {
  expect(namesIn('ensemble')).toEqual(ENSEMBLE_BLOCKS);
});
