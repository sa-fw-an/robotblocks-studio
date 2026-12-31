import { expect, test } from 'vitest';
import { readAnswer } from '../answer-parts';

test('lines that start with "- " become a list, the others a paragraph', () => {
  expect(readAnswer('Try this:\n- add a note\n- press Play')).toEqual([
    { kind: 'paragraph', words: [{ text: 'Try this:', isBold: false }] },
    {
      kind: 'list',
      items: [[{ text: 'add a note', isBold: false }], [{ text: 'press Play', isBold: false }]],
    },
  ]);
});

test('an empty line starts a new paragraph, a line end is only a space, and ** marks bold words', () => {
  expect(readAnswer('Look at **repeat**.\n\nWell\ndone!')).toEqual([
    {
      kind: 'paragraph',
      words: [
        { text: 'Look at ', isBold: false },
        { text: 'repeat', isBold: true },
        { text: '.', isBold: false },
      ],
    },
    { kind: 'paragraph', words: ['Well', ' ', 'done!'].map((text) => ({ text, isBold: false })) },
  ]);
});

test('HTML in an answer stays plain text', () => {
  expect(readAnswer('<img src=x onerror=alert(1)>')).toEqual([
    { kind: 'paragraph', words: [{ text: '<img src=x onerror=alert(1)>', isBold: false }] },
  ]);
});

test('a block of code keeps its lines, even when the model forgot to end it', () => {
  const code = { kind: 'code', text: 'mouse.forward(1);\n  mouse.right(90);' };
  const before = { kind: 'paragraph', words: [{ text: 'Try:', isBold: false }] };

  expect(readAnswer(`Try:\n\`\`\`js \n${code.text}\n\`\`\``)).toEqual([before, code]);
  expect(readAnswer(`Try:\n\`\`\`js\n${code.text}`)).toEqual([before, code]);
});

test('numbered lines become steps, which keep their numbers over an empty line', () => {
  expect(readAnswer('1. add a note\n2) press Play\n\n3. listen')).toEqual([
    {
      kind: 'steps',
      start: 1,
      items: [[{ text: 'add a note', isBold: false }], [{ text: 'press Play', isBold: false }]],
    },
    { kind: 'steps', start: 3, items: [[{ text: 'listen', isBold: false }]] },
  ]);
});

test('words between backticks are code, and bold ones lose their backticks', () => {
  expect(readAnswer('Use `setInstrument` in **`start`**.')).toEqual([
    {
      kind: 'paragraph',
      words: [
        { text: 'Use ', isBold: false },
        { text: 'setInstrument', isBold: false, isCode: true },
        { text: ' in ', isBold: false },
        { text: 'start', isBold: true },
        { text: '.', isBold: false },
      ],
    },
  ]);
});
