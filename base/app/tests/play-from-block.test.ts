import type { PlayFromAnswer } from '@rbs/engine';
import { expect, test } from 'vitest';
import { playFromBlock } from '../src/index';

async function wordsAfter(answer: PlayFromAnswer): Promise<string[]> {
  const shown: string[] = [];
  const parts = {
    run: { playFrom: () => Promise.resolve(answer) },
    notifications: { notify: ({ words }: { words: string }) => shown.push(words) },
    findText: (key: string) => key,
  };
  await playFromBlock(parts, 'b1', true);
  return shown;
}

test('the menu says why nothing plays, and is quiet otherwise', async () => {
  expect(await wordsAfter('notReached')).toEqual(['window.blockNotReached']);
  expect(await wordsAfter('takesNoTime')).toEqual(['window.blockTakesNoTime']);
  expect(await wordsAfter('playing')).toEqual([]);
  expect(await wordsAfter('cancelled')).toEqual([]);
});
