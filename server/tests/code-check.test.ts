import { expect, test } from 'vitest';
import { codeProblem } from '../ai/code-check.ts';

const FINE = [
  'async function stack1(mouse) {',
  "  await mouse.start('', async () => {",
  '    // let the turtle spin',
  '    for (let i = 0; i < 24; i++) {',
  "      await mouse.print('const and let are words');",
  '      await mouse.right(15);',
  '    }',
  '  });',
  '}',
].join('\n');

test('a program in the language, with words like let in comments and text, has no problem', () => {
  expect(codeProblem(FINE)).toBeUndefined();
});

test('variables, functions of its own and the loop counter in a value are problems to send back', () => {
  expect(codeProblem('const width = 300;')).toContain('variables');
  expect(codeProblem('let width = 300;')).toContain('variables');
  expect(codeProblem('async function drawStripe(x, y) {}')).toContain('functions of your own');
  expect(codeProblem('    await mouse.setHeading(i * 15);')).toContain('loop counter');
});

const fillAfter = (calls: string) =>
  `async function stack1(mouse) {\n${calls}\nawait mouse.fill(async () => {\nawait mouse.forward(100);\n});\n}`;

test('a filled shape at a new place that never faces the turtle is sent back, as it comes out turned', () => {
  expect(codeProblem(fillAfter('await mouse.setXY(-600, -200);'))).toContain('setHeading');
  expect(
    codeProblem(fillAfter('await mouse.setXY(-600, -200);\nawait mouse.setHeading(90);')),
  ).toBeUndefined();
});

test('a program of 40,000 empty lines is checked at once', () => {
  const start = performance.now();

  expect(codeProblem('\n'.repeat(40_000))).toBeUndefined();

  expect(performance.now() - start).toBeLessThan(500);
});
