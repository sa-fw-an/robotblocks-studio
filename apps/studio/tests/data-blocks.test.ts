import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import { openProject, printedLines, startTestBase } from './test-base';

function printOf(valueBlock: string, slots = {}) {
  return withPlug(block('logic.print'), 'value', block(valueBlock, slots));
}

async function runStacks(...stacks: Parameters<typeof projectText>[0]) {
  const base = await startTestBase(['logic', 'data']);
  openProject(base, projectText(stacks));
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return printedLines(result.messages);
}

test('a heap program pushes, pops, indexes and shows its heap with no screen', async () => {
  const printed = await runStacks([
    block('data.push', { value: 1 }),
    block('data.push', { value: 2 }),
    block('data.push', { value: 'sol' }),
    printOf('data.pop'),
    printOf('data.length'),
    block('data.set-entry', { index: 4, value: 'x' }),
    printOf('data.index', { index: -1 }),
    block('data.reverse'),
    block('data.show-heap'),
    printOf('data.pop'),
    block('data.empty'),
    printOf('data.pop'),
  ]);

  expect(printed).toEqual(['sol', '2', 'x', '["x",0,2,1]', '1', '0']);
});

test('a dictionary set in one stack is read in another, and each stack keeps its own heap', async () => {
  const printed = await runStacks(
    [
      block('data.push', { value: 5 }),
      block('data.set', { name: 'Scores', key: 'Ana', value: 3 }),
      block('data.set-dictionary', { name: 'Notes', dictionary: '{"do": 1}' }),
    ],
    [
      block('logic.wait', { seconds: 1 }),
      printOf('data.get', { name: 'scores', key: 'Ana' }),
      block('data.show-dictionary', { name: 'Notes' }),
      printOf('data.length'),
    ],
  );

  expect(printed).toEqual(['3', '{"do":1}', '0']);
});

test('an export reads and sends no heap at a web address, and carries on', async () => {
  const base = await startTestBase(['logic', 'data']);
  openProject(
    base,
    projectText([
      [
        block('data.push', { value: 1 }),
        block('data.load-heap-from-web', { address: '/heap.json' }),
        block('data.save-heap-to-web', { address: '/answer' }),
        block('data.show-heap'),
      ],
    ]),
  );

  const render = await base.kernel.apiFor('data').engine.renderHeadless(base.program.read());

  expect(render.endReason).toBe('finished');
  expect(printedLines(render.messages)).toEqual(['[1]']);
});
