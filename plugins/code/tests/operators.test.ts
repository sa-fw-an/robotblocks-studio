import { expect, test } from 'vitest';
import type { BlockId, ProjectBlock } from '@rbs/plugin-api';
import { readCode } from '../read-code';
import { writeCode } from '../write-code';
import { readTree, stacksOf } from './block-tree';
import { makeProject } from './make-project';
import { testShapes } from './test-blocks';

const SHAPES = testShapes();

// A print of the value block b1, with the other blocks plugged into it.
function printOf(blocks: Record<BlockId, ProjectBlock>) {
  return makeProject({ p: { name: 'logic.print', slots: { value: { block: 'b1' } } }, ...blocks }, [
    'p',
  ]);
}

function lineOf(blocks: Record<BlockId, ProjectBlock>): string | undefined {
  return writeCode(printOf(blocks), SHAPES, "can't show")[1]?.text.trim();
}

function readsBack(blocks: Record<BlockId, ProjectBlock>): void {
  const project = printOf(blocks);
  const text = writeCode(project, SHAPES, "can't show")
    .map((line) => line.text)
    .join('\n');
  const read = readCode(text, SHAPES);
  if ('problem' in read) throw read.problem;
  expect(read.stacks.map((stack) => stack.blocks.map(readTree))).toEqual(stacksOf(project, SHAPES));
}

function get(name: string): ProjectBlock {
  return { name: 'logic.get', slots: { name } };
}

function readPrinted(value: string) {
  const read = readCode(`async function stack1(mouse) {\n  mouse.print(${value});\n}`, SHAPES);
  if ('problem' in read) throw read.problem;
  return read.stacks[0]?.blocks.map(readTree)[0]?.slots.value;
}

test('plus is written as a + b, with no brackets', () => {
  const blocks = {
    b1: { name: 'logic.plus', slots: { left: { block: 'a' }, right: 2 } },
    a: get('a'),
  };

  expect(lineOf(blocks)).toBe("await mouse.print(mouse.get('a') + 2);");
});

test('plus inside times keeps its brackets, and times inside plus needs none', () => {
  const blocks = {
    b1: { name: 'logic.plus', slots: { left: { block: 'b2' }, right: { block: 'b3' } } },
    b2: { name: 'logic.times', slots: { left: { block: 'b4' }, right: 3 } },
    b3: { name: 'logic.times', slots: { left: 4, right: 5 } },
    b4: { name: 'logic.plus', slots: { left: 1, right: 2 } },
  };

  expect(lineOf(blocks)).toBe('await mouse.print((1 + 2) * 3 + 4 * 5);');
  readsBack(blocks);
});

test('a minus on the right keeps its brackets, so a - (b - c) reads back as written', () => {
  const blocks = {
    b1: { name: 'logic.minus', slots: { left: 1, right: { block: 'b2' } } },
    b2: { name: 'logic.minus', slots: { left: 2, right: 3 } },
  };

  expect(lineOf(blocks)).toBe('await mouse.print(1 - (2 - 3));');
  readsBack(blocks);
});

test('and, or, not and comparisons follow JavaScript order', () => {
  const blocks = {
    b1: { name: 'logic.or', slots: { left: { block: 'b2' }, right: { block: 'b3' } } },
    b2: { name: 'logic.and', slots: { left: { block: 'b4' }, right: true } },
    b3: { name: 'logic.not', slots: { value: { block: 'b5' } } },
    b4: { name: 'logic.less', slots: { left: -1, right: 2 } },
    b5: { name: 'logic.or', slots: { left: false, right: true } },
  };

  expect(lineOf(blocks)).toBe('await mouse.print(-1 < 2 && true || !(false || true));');
  readsBack(blocks);
});

test('a list beside a sign is in brackets, so it is not read as the list of a slot', () => {
  const blocks = { b1: { name: 'logic.plus', slots: { left: [1, 2], right: 3 } } };

  expect(lineOf(blocks)).toBe('await mouse.print(([1, 2]) + 3);');
  readsBack(blocks);
});

test('times is read before plus, and signs of one kind from the left', () => {
  expect(readPrinted('1 + 2 * 3 - 4')).toEqual({
    name: 'logic.minus',
    slots: {
      left: {
        name: 'logic.plus',
        slots: {
          left: 1,
          right: { name: 'logic.times', slots: { left: 2, right: 3 }, inside: {} },
        },
        inside: {},
      },
      right: 4,
    },
    inside: {},
  });
});

test('a - 1 with no spaces is a minus, and a minus before a number makes it negative', () => {
  expect(readPrinted('3-1')).toMatchObject({ name: 'logic.minus', slots: { left: 3, right: 1 } });
  expect(readPrinted('3 - -1')).toMatchObject({ slots: { left: 3, right: -1 } });
});

test('the old call form still reads back as the same block', () => {
  expect(readPrinted('mouse.plus(1, 2)')).toEqual(readPrinted('1 + 2'));
});

test('a value that does not fit beside a sign is a problem', () => {
  const read = readCode("async function stack1(mouse) {\n  mouse.print(1 < 'a');\n}", SHAPES);

  expect(read).toMatchObject({ problem: { key: 'problems.notFit', line: 2 } });
});
