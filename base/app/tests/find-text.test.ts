import { expect, test } from 'vitest';
import { makeFindText } from '../src/index';

const ENGLISH = {
  sea: { title: 'Sea', swim: { label: 'swim', slots: { far: 'far' } } },
};

test('a key finds its words by walking into the plugin text file', () => {
  const findText = makeFindText(ENGLISH, ENGLISH);

  expect(findText('sea.swim.slots.far')).toBe('far');
});

test('the chosen language wins over English', () => {
  const findText = makeFindText({ sea: { swim: { label: 'nadar' } } }, ENGLISH);

  expect(findText('sea.swim.label')).toBe('nadar');
});

test('"Translation missing some keys": those words show in English', () => {
  const findText = makeFindText({ sea: { swim: { label: 'nadar' } } }, ENGLISH);

  expect(findText('sea.title')).toBe('Sea');
});

test('a key with no words anywhere gives back the key itself', () => {
  const findText = makeFindText({}, ENGLISH);

  expect(findText('sea.swim.help')).toBe('sea.swim.help');
  expect(findText('lake.title')).toBe('lake.title');
});

test('a key that stops at a group of words, not words, gives back the key', () => {
  const findText = makeFindText({}, ENGLISH);

  expect(findText('sea.swim')).toBe('sea.swim');
});
