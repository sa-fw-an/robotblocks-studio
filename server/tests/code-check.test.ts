import { expect, test } from 'vitest';
import { codeProblem as problemWith } from '../ai/code-check.ts';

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

const codeProblem = (code: string) => problemWith(code, ['start', 'whenClicked']);

test('a program in the language, with words like let in comments and text, has no problem', () => {
  expect(codeProblem(FINE)).toBeUndefined();
});

test('variables, functions of its own and the loop counter in a value are problems to send back', () => {
  expect(codeProblem('const width = 300;')).toContain('variables');
  expect(codeProblem('let width = 300;')).toContain('variables');
  expect(codeProblem('async function drawStripe(x, y) {}')).toContain('functions of your own');
  expect(codeProblem('    await mouse.setHeading(i * 15);')).toContain('loop counter');
  const rows = 'for (let row = 0; row < 8; row++) { if (row % 2 === 0) { await mouse.clear(); } }';
  expect(codeProblem(rows)).toContain('the loop counter row can only count');
});

test('a program of 40,000 empty lines is checked at once', () => {
  const start = performance.now();

  expect(codeProblem('\n'.repeat(40_000))).toBeUndefined();

  expect(performance.now() - start).toBeLessThan(500);
});

test('a loop may count up to a value, and its counter may share its name with a field', () => {
  const upToBox = "for (let i = 0; i < mouse.get('n'); i++) {";
  const loop = (head: string, inside: string) => `${head}\n  await mouse.${inside};\n}`;

  expect(codeProblem(loop(upToBox, 'right(15)'))).toBeUndefined();
  expect(codeProblem(loop(upToBox, 'right(i * 9)'))).toContain('loop counter');
  const octaves = 'for (let octave = 0; octave < 3; octave++) {';
  expect(codeProblem(loop(octaves, "playPitch({ name: 'C', octave: 4 })"))).toBeUndefined();
  expect(codeProblem(loop(octaves, "playPitch({ name: 'C', octave: octave })"))).toContain(
    'octave',
  );
});

test('a block that is the only one of its own stack is a problem inside a start block, but not beside it', () => {
  const click = 'await mouse.whenClicked(async () => { await mouse.clear(); });';
  const start = (inside: string) => `await mouse.start('', async () => { ${inside} });`;
  const stack = (inside: string) => `async function stack1(mouse) { ${inside} }\n`;

  expect(codeProblem(stack(start(click)))).toContain(
    'give whenClicked an async function of its own',
  );
  expect(codeProblem(stack(start('')) + stack(click))).toBeUndefined();
});

test('every mistake is told at once, since the model is asked only once more', () => {
  const problem = codeProblem('const size = 3;\nasync function draw(x) {}');

  expect(problem).toContain('variables');
  expect(problem).toContain('functions of your own');
});
