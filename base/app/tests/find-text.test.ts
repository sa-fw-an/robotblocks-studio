import { expect, test } from 'vitest';
import { makeFindText } from '../src/index';

const ENGLISH = {
  sea: { title: 'Sea', swim: { label: 'swim', slots: { far: 'far' } } },
};

test('words come in the chosen language, or in English where a translation leaves them out', () => {
  const findText = makeFindText({ sea: { swim: { label: 'nadar' } } }, ENGLISH);

  expect(findText('sea.swim.label')).toBe('nadar');
  expect(findText('sea.swim.slots.far')).toBe('far');
});

test('a key with no words, or that stops at a group of words, gives back the key itself', () => {
  const findText = makeFindText({}, ENGLISH);

  for (const key of ['sea.swim.help', 'lake.title', 'sea.swim']) expect(findText(key)).toBe(key);
});
