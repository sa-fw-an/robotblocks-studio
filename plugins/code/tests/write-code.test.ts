import { expect, test } from 'vitest';
import { writeCode } from '../write-code';
import { makeProject } from './make-project';
import { testShapes } from './test-blocks';

const CANT_SHOW = "can't show";
const SHAPES = testShapes();

function codeOf(...args: Parameters<typeof makeProject>): string[] {
  return writeCode(makeProject(...args), SHAPES, CANT_SHOW).map((line) => line.text);
}

test('a start stack is one async function with a call per block', () => {
  const code = codeOf(
    {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { name: 'turtle.forward', slots: { steps: 50 }, next: 'b3' },
      b3: { name: 'turtle.right', slots: { degrees: 90 } },
    },
    ['b1'],
  );

  expect(code).toEqual([
    'async function stack1(mouse) {',
    "  await mouse.start('', async () => {",
    '    await mouse.forward(50);',
    '    await mouse.right(90);',
    '  });',
    '}',
  ]);
});

test('a slot that is not saved is written with its default', () => {
  const code = codeOf({ b1: { name: 'logic.wait' } }, ['b1']);

  expect(code[1]).toBe('  await mouse.wait(1);');
});

test('repeat is a for loop, and a loop inside it counts with j', () => {
  const code = codeOf(
    {
      b1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'b2' } },
      b2: { name: 'logic.repeat', slots: { times: 3 }, inside: { do: 'b3' } },
      b3: { name: 'turtle.pen-up' },
    },
    ['b1'],
  );

  expect(code.slice(1, 6)).toEqual([
    '  for (let i = 0; i < 2; i++) {',
    '    for (let j = 0; j < 3; j++) {',
    '      await mouse.penUp();',
    '    }',
    '  }',
  ]);
});

test('if-else writes both mouths, split by else', () => {
  const code = codeOf(
    {
      b1: {
        name: 'logic.if-else',
        slots: { test: { block: 'b2' } },
        inside: { then: 'b3', else: 'b4' },
      },
      b2: { name: 'logic.less', slots: { left: { block: 'b5' }, right: 5 } },
      b3: { name: 'logic.print', slots: { value: 'small' } },
      b4: { name: 'logic.print', slots: { value: 'big' } },
      b5: { name: 'logic.random', slots: { from: 1, to: 10 } },
    },
    ['b1'],
  );

  expect(code.slice(1, 6)).toEqual([
    '  if (mouse.less(mouse.random(1, 10), 5)) {',
    "    await mouse.print('small');",
    '  } else {',
    "    await mouse.print('big');",
    '  }',
  ]);
});

test('a note holds its pitches in an async function, and a pitch is written as an object', () => {
  const code = codeOf(
    {
      b1: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'b2' } },
      b2: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } },
    },
    ['b1'],
  );

  expect(code.slice(1, 4)).toEqual([
    "  await mouse.playNote('1/8', async () => {",
    "    await mouse.playPitch({ name: 'la', octave: 4 });",
    '  });',
  ]);
});

test('a block the code view does not know becomes a marked comment line, not a lost line', () => {
  const lines = writeCode(
    makeProject(
      {
        b1: { name: 'turtle.bezier', next: 'b2' },
        b2: { name: 'turtle.forward', slots: { steps: { block: 'b3' } } },
        b3: { name: 'turtle.mystery' },
      },
      ['b1'],
    ),
    SHAPES,
    CANT_SHOW,
  );

  expect(lines.slice(1, 3)).toEqual([
    { text: "  // ! turtle.bezier: can't show", block: 'b1' },
    { text: "  // ! turtle.forward: can't show", block: 'b2' },
  ]);
});

test('text is quoted so the code reads it back the same', () => {
  const code = codeOf({ b1: { name: 'logic.print', slots: { value: "it's a\\b\nc" } } }, ['b1']);

  expect(code[1]).toBe("  await mouse.print('it\\'s a\\\\b\\nc');");
});

test('each line written from a block names that block, so a click can show it', () => {
  const lines = writeCode(makeProject({ b7: { name: 'turtle.clear' } }, ['b7']), SHAPES, CANT_SHOW);

  expect(lines.map((line) => line.block)).toEqual([undefined, 'b7', undefined]);
});

test('two stacks are two functions, with an empty line between them', () => {
  const code = codeOf({ b1: { name: 'turtle.clear' }, b2: { name: 'turtle.pen-down' } }, [
    'b1',
    'b2',
  ]);

  expect(code).toEqual([
    'async function stack1(mouse) {',
    '  await mouse.clear();',
    '}',
    '',
    'async function stack2(mouse) {',
    '  await mouse.penDown();',
    '}',
  ]);
});
