import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { openProject, printedLines, startTestBase } from './test-base';

function numberBlock(value: number): TestBlock {
  return block('logic.number', { value });
}

function printRandom(from: number, to: number): TestBlock {
  const random = withPlug(block('logic.random'), 'from', numberBlock(from));
  return withPlug(block('logic.print'), 'value', withPlug(random, 'to', numberBlock(to)));
}

function repeatTimes(times: number): TestBlock {
  const repeat = block('logic.repeat', {}, [block('logic.print', { value: 'hi' })]);
  return withPlug(repeat, 'times', numberBlock(times));
}

async function runStack(chain: TestBlock[]) {
  const base = await startTestBase(['logic']);
  openProject(base, projectText([chain]));
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return printedLines(result.messages);
}

test('repeat 2.5 runs its mouth 2 times, and a number below 1 runs it 0 times', async () => {
  const printed = await runStack([repeatTimes(2.5), repeatTimes(0.5), repeatTimes(-3)]);

  expect(printed).toEqual(['hi', 'hi']);
});

test('random between decimals picks a whole number inside them', async () => {
  const printed = await runStack(Array.from({ length: 20 }, () => printRandom(1.5, 3.5)));

  expect(new Set(printed)).toEqual(new Set(['2', '3']));
});

test('random with no whole number between its numbers gives the lower one', async () => {
  const printed = await runStack([printRandom(2.8, 2.2)]);

  expect(printed).toEqual(['2.2']);
});
