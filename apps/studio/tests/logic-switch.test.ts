import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { openProject, printedLines, startTestBase } from './test-base';

function printing(text: string): TestBlock[] {
  return [block('logic.print', { value: text })];
}

// A switch with its default first, before the cases.
function switchWithDefaultFirst(value: number): TestBlock {
  return block('logic.switch', { value }, [
    block('logic.default', {}, printing('other')),
    block('logic.case', { value: 1 }, printing('one')),
    block('logic.case', { value: 2 }, printing('two')),
  ]);
}

async function runStack(chain: TestBlock[]) {
  const base = await startTestBase(['logic']);
  openProject(base, projectText([chain]));
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return printedLines(result.messages);
}

test('a default placed before a matching case does not run', async () => {
  expect(await runStack([switchWithDefaultFirst(2)])).toEqual(['two']);
});

test('a default placed before the cases runs when no case matches', async () => {
  expect(await runStack([switchWithDefaultFirst(5)])).toEqual(['other']);
});
