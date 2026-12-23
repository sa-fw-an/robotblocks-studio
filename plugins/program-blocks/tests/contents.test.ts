import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

// The released block names. Released names never change, so this list only grows.
const PROGRAM_BLOCKS = ['make-block', 'connect-block', 'run-block', 'move-block', 'delete-block'];

function namesIn(palette: string): string[] {
  return blocks.filter((block) => block.palette === palette).map((block) => block.name);
}

test('every program block exists, in its palette, by its exact name', () => {
  expect(namesIn('program')).toEqual(PROGRAM_BLOCKS);
});
