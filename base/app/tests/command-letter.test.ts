// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { commandLetter } from '../src/command-letter';
import { findWindowKeyAction } from '../src/window/window-keys';

test('Caps Lock does not change the letter', () => {
  expect(commandLetter({ key: 'C', code: 'KeyC' })).toBe('c');
});

test('on an Arabic keyboard the letter comes from where the key sits', () => {
  expect(commandLetter({ key: 'ؤ', code: 'KeyC' })).toBe('c');
});

test('on a Latin keyboard with other places, the typed letter counts', () => {
  expect(commandLetter({ key: 'a', code: 'KeyQ' })).toBe('a');
  expect(commandLetter({ key: ';', code: 'KeyZ' })).toBe(';');
});

test('Ctrl with the Z key undoes on an Arabic keyboard', () => {
  const press = {
    key: 'ئ',
    code: 'KeyZ',
    ctrlKey: true,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    target: null,
    defaultPrevented: false,
  };

  expect(findWindowKeyAction(press)).toBe('undo');
});
