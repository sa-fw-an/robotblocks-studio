// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { isTyping } from '../src/window/window-keys';

test('a key is typing in a text box or a word inside an editable box, not on a button', () => {
  const box = document.createElement('div');
  box.setAttribute('contenteditable', 'true');
  const word = document.createElement('span');
  box.append(word);

  expect(isTyping(document.createElement('input'))).toBe(true);
  expect(isTyping(word)).toBe(true);
  expect(isTyping(document.createElement('button'))).toBe(false);
});
