import { expect, test } from 'vitest';
import type { BlockId, ProjectBlock } from '@rbs/plugin-api';
import { readCode } from '../read-code';
import { writeCode } from '../write-code';
import { readTree, stacksOf } from './block-tree';
import { makeProject } from './make-project';
import { testShapes } from './test-blocks';

const SHAPES = testShapes();

function linesOf(blocks: Record<BlockId, ProjectBlock>): string[] {
  return writeCode(makeProject(blocks, ['b1']), SHAPES, "can't show").map((line) => line.text);
}

function readTrees(text: string) {
  const read = readCode(text, SHAPES);
  if ('problem' in read) throw read.problem;
  return read.stacks.map((stack) => stack.blocks.map(readTree));
}

function expectReadsBack(blocks: Record<BlockId, ProjectBlock>): void {
  const project = makeProject(blocks, ['b1']);
  expect(readTrees(linesOf(blocks).join('\n'))).toEqual(stacksOf(project, SHAPES));
}

function print(value: string, next?: BlockId): ProjectBlock {
  return { name: 'logic.print', slots: { value }, next };
}

const ELSE_IF_CHAIN: Record<BlockId, ProjectBlock> = {
  b1: { name: 'logic.if-else', slots: { test: true }, inside: { then: 'p1', else: 'b2' } },
  b2: { name: 'logic.if-else', slots: { test: false }, inside: { then: 'p2', else: 'b3' } },
  b3: { name: 'logic.if', slots: { test: true }, inside: { do: 'p3' } },
  p1: print('one'),
  p2: print('two'),
  p3: print('three'),
};

test('an if-else whose else holds only an if is written as else if', () => {
  expect(linesOf(ELSE_IF_CHAIN).slice(1, -1)).toEqual([
    '  if (true) {',
    "    await mouse.print('one');",
    '  } else if (false) {',
    "    await mouse.print('two');",
    '  } else if (true) {',
    "    await mouse.print('three');",
    '  }',
  ]);
});

test('else if reads back as the same blocks', () => {
  expectReadsBack(ELSE_IF_CHAIN);
});

test('an else holding an if and another block keeps its braces', () => {
  const blocks = {
    b1: { name: 'logic.if-else', slots: { test: true }, inside: { else: 'b2' } },
    b2: { name: 'logic.if', slots: { test: true }, next: 'p1' },
    p1: print('after'),
  };

  expect(linesOf(blocks)[2]).toBe('  } else {');
  expectReadsBack(blocks);
});

test('a folded block after else if keeps its folded mark', () => {
  const blocks = {
    b1: { name: 'logic.if-else', slots: { test: true }, inside: { else: 'b2' } },
    b2: { name: 'logic.if', slots: { test: false }, collapsed: true as const },
  };

  expect(linesOf(blocks)[2]).toBe('  } else if (false) { // folded');
  expectReadsBack(blocks);
});

test('a comment block is a // line of its own, and reads back as a comment block', () => {
  const blocks = {
    b1: { name: 'logic.comment', slots: { text: 'draw the roof' }, next: 'b2' },
    b2: { name: 'logic.comment', slots: { text: '' }, next: 'b3' },
    b3: print('hi'),
  };

  expect(linesOf(blocks).slice(1, 3)).toEqual(['  // draw the roof', '  //']);
  expectReadsBack(blocks);
});

test('a comment that a // line could not hold is written as its call', () => {
  const blocks = {
    b1: { name: 'logic.comment', slots: { text: 'two\nlines' }, next: 'b2' },
    b2: { name: 'logic.comment', slots: { text: '! first' } },
  };

  expect(linesOf(blocks).slice(1, 3)).toEqual([
    "  await mouse.comment('two\\nlines');",
    "  await mouse.comment('! first');",
  ]);
  expectReadsBack(blocks);
});

test('a comment after code, or outside a function, is only a comment', () => {
  const trees = readTrees(
    ['// my drawing', 'async function stack1(mouse) {', "  mouse.print('hi'); // say hi", '}'].join(
      '\n',
    ),
  );

  expect(trees).toEqual([[{ name: 'logic.print', slots: { value: 'hi' }, inside: {} }]]);
});

test('a comment just before a closing brace is still a comment block', () => {
  const trees = readTrees(['async function stack1(mouse) {', '  // the end', '}'].join('\n'));

  expect(trees).toEqual([[{ name: 'logic.comment', slots: { text: 'the end' }, inside: {} }]]);
});
