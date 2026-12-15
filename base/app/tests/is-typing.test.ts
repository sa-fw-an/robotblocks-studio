// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { isTyping } from '../src/window/window-keys';

test('a key in a text box is typing', () => {
  expect(isTyping(document.createElement('input'))).toBe(true);
});

test('a key in a word inside an editable box is typing too', () => {
  const box = document.createElement('div');
  box.setAttribute('contenteditable', 'true');
  const word = document.createElement('span');
  box.append(word);

  expect(isTyping(word)).toBe(true);
});

test('a key on a button is not typing', () => {
  expect(isTyping(document.createElement('button'))).toBe(false);
});
