import { expect, test } from 'vitest';
import { readCode } from '../read-code';
import { testShapes } from './test-blocks';

const SHAPES = testShapes();

function problemOf(text: string) {
  const read = readCode(text, SHAPES);
  if (!('problem' in read)) throw new Error('The code read with no problem');
  return { key: read.problem.key, line: read.problem.line, marks: read.problem.marks };
}

function inStack(...lines: string[]): string {
  return ['async function stack1(mouse) {', ...lines, '}'].join('\n');
}

test('a line for a block the code view could not show stops the reading at that line', () => {
  expect(problemOf(inStack('  await mouse.clear();', '  // ! turtle.bezier: no'))).toEqual({
    key: 'problems.cantShow',
    line: 3,
    marks: {},
  });
});

test('code that is not a mouse call is refused, so nothing in it can run', () => {
  expect(problemOf(inStack("  eval('alert(1)');"))).toEqual({
    key: 'problems.expected',
    line: 2,
    marks: { text: 'mouse' },
  });
});

test('a sign outside the subset, like ^, names its line and only that sign', () => {
  expect(problemOf(inStack('  await mouse.forward(1 ^ 2);'))).toEqual({
    key: 'problems.unexpected',
    line: 2,
    marks: { text: '^' },
  });
});

test('a method the code view does not know is named', () => {
  expect(problemOf(inStack('  await mouse.fly(3);'))).toEqual({
    key: 'problems.unknownMethod',
    line: 2,
    marks: { text: 'fly' },
  });
});

test('a call with the wrong parts shows how to write it', () => {
  expect(problemOf(inStack('  await mouse.arc(90);'))).toEqual({
    key: 'problems.wrongParts',
    line: 2,
    marks: { text: 'mouse.arc(90, 100)' },
  });
});

test('blocks put in a block with no mouth are named as the problem, not its values', () => {
  const code = inStack('  await mouse.arc(90, 100, async () => {', '  });');

  expect(problemOf(code)).toEqual({
    key: 'problems.noMouth',
    line: 2,
    marks: { text: 'mouse.arc(90, 100)' },
  });
});

test('a value block on its own line is refused', () => {
  expect(problemOf(inStack('  await mouse.random(1, 6);')).key).toBe('problems.notCommand');
});

test('a block on its own line can not go in a slot', () => {
  expect(problemOf(inStack('  await mouse.print(mouse.clear());')).key).toBe('problems.notValue');
});

test('a Start block must be the only block of its stack', () => {
  const code = inStack('  await mouse.clear();', "  await mouse.start('', async () => {", '  });');

  expect(problemOf(code)).toMatchObject({ key: 'problems.startAlone', line: 3 });
});

test('nothing can come after forever', () => {
  const code = inStack('  await mouse.forever(async () => {', '  });', '  await mouse.clear();');

  expect(problemOf(code)).toMatchObject({ key: 'problems.nothingAfter', line: 4 });
});

test('a repeat loop uses one name in all three places', () => {
  const code = inStack('  for (let i = 0; j < 4; i++) {', '  }');

  expect(problemOf(code)).toEqual({ key: 'problems.loopName', line: 2, marks: { text: 'i' } });
});

test('a loop that counts down, by twos or up to a number is told how a repeat loop is written', () => {
  const heads = ['let i = 3; i > 0; i--', 'let i = 0; i <= 3; i++', 'let i = 0; i < 8; i += 2'];

  for (const head of heads) {
    expect(problemOf(inStack(`  for (${head}) {`, '  }'))).toEqual({
      key: 'problems.loopHead',
      line: 2,
      marks: { text: 'for (let i = 0; i < 4; i++)' },
    });
  }
});

test('code that stops too soon says so at its last line', () => {
  expect(problemOf('async function stack1(mouse) {\n  await mouse.clear();')).toEqual({
    key: 'problems.endOfCode',
    line: 2,
    marks: {},
  });
});

test('code nested too deep is refused instead of running out of room', () => {
  const deep = `${'if (true) {'.repeat(300)}${'}'.repeat(300)}`;

  expect(problemOf(inStack(deep)).key).toBe('problems.tooDeep');
});

test('an escape the code view does not know in a string is refused', () => {
  expect(problemOf(inStack("  await mouse.print('\\u0041');")).key).toBe('problems.unexpected');
});

test('an object that looks like a plugged block is refused, so code never links to a block by id', () => {
  expect(problemOf(inStack("  await mouse.print({ block: 'b1' });"))).toEqual({
    key: 'problems.unexpected',
    line: 2,
    marks: { text: 'block' },
  });
});

test('a value that does not fit its slot is refused, like text for the times of a repeat', () => {
  expect(problemOf(inStack("  for (let i = 0; i < 'abc'; i++) {", '  }'))).toEqual({
    key: 'problems.notFit',
    line: 2,
    marks: { text: 'times' },
  });
});

test('a plain value block can not be left empty', () => {
  expect(problemOf(inStack('  await mouse.print(mouse.number(null));'))).toMatchObject({
    key: 'problems.notFit',
    marks: { text: 'value' },
  });
});

test('a slot that grows needs a list, and its items must fit', () => {
  expect(problemOf(inStack("  await mouse.doAction('jump', 3);")).key).toBe('problems.notFit');
});

test('a fraction slot takes a fraction written as text, but not other text', () => {
  expect(problemOf(inStack("  await mouse.changeBy('box', 'half');")).key).toBe('problems.notFit');
});

test("a Start's slot can not hold a plugged block, which would never be worked out", () => {
  const plugged =
    "async function stack1(mouse) {\n  await mouse.start(mouse.calc('jump', []), async () => {});\n}";
  expect(problemOf(plugged)).toMatchObject({ key: 'problems.notFit', marks: { text: 'name' } });
});

test('a plain value block can not hold a plugged block, which the editor could never show', () => {
  expect(
    problemOf(inStack('  await mouse.print(mouse.number(mouse.random(1, 10)));')),
  ).toMatchObject({ key: 'problems.notFit', marks: { text: 'value' } });
});

test('a comment of my own that starts with ! is a comment block, not a problem', () => {
  expect(
    readCode(inStack('  // ! check this later', '  await mouse.clear();'), SHAPES),
  ).toMatchObject({
    stacks: [
      { blocks: [{ name: 'logic.comment', slots: { text: { plain: '! check this later' } } }, {}] },
    ],
  });
});
