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

test('an empty line starts a new paragraph, and ** marks bold words', () => {
  expect(readAnswer('Look at **repeat**.\n\nWell done!')).toEqual([
    {
      kind: 'paragraph',
      words: [
        { text: 'Look at ', isBold: false },
        { text: 'repeat', isBold: true },
        { text: '.', isBold: false },
      ],
    },
    { kind: 'paragraph', words: [{ text: 'Well done!', isBold: false }] },
  ]);
});

test('HTML in an answer stays plain text', () => {
  expect(readAnswer('<img src=x onerror=alert(1)>')).toEqual([
    { kind: 'paragraph', words: [{ text: '<img src=x onerror=alert(1)>', isBold: false }] },
  ]);
});
