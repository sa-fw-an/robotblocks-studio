// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { readAnything } from '../src/pickers/read-typed';
import { AnythingBox, TextBox, makeTypedTextPicker } from '../src/pickers/text-pickers';
import { renderPicker } from './picker-setup';

afterEach(cleanup);

function typeAndPressEnter(text: string): void {
  const box = screen.getByRole('textbox', { name: 'Type a value' });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.submit(box);
}

test('the text box commits the typed text', () => {
  const calls = renderPicker(TextBox, { value: 'hello' });
  typeAndPressEnter('good morning');
  expect(calls.commits).toEqual(['good morning']);
});

test('the text box keeps 12 as text', () => {
  const calls = renderPicker(TextBox, { value: '' });
  typeAndPressEnter('12');
  expect(calls.commits).toEqual(['12']);
});

test('a text slot that must not be empty refuses empty text', () => {
  const calls = renderPicker(TextBox, { value: 'hello', rules: { notEmpty: true } });
  typeAndPressEnter('  ');
  expect(screen.getByText("This can't be empty.")).toBeDefined();
  expect(calls.commits).toEqual([]);
});

test('a picker problem is said through the one announcer, with no live region of its own', () => {
  const calls = renderPicker(TextBox, { value: 'hello', rules: { notEmpty: true } });
  typeAndPressEnter('  ');
  expect(calls.announced).toEqual(["This can't be empty."]);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the anything box takes a typed number as a number', () => {
  const calls = renderPicker(AnythingBox, { value: 'hello' });
  typeAndPressEnter('12');
  expect(calls.commits).toEqual([12]);
});

test('the anything box takes other typing as text', () => {
  const calls = renderPicker(AnythingBox, { value: 0 });
  typeAndPressEnter('hello');
  expect(calls.commits).toEqual(['hello']);
});

test("a plugin slot type's text box starts empty for an empty slot", () => {
  const ShellText = makeTypedTextPicker({
    name: 'shell',
    holds: 'text',
    toText: (value) => JSON.stringify(value),
    fromText: (text) => text,
  });
  renderPicker(ShellText, { value: null });
  expect(screen.getByRole('textbox', { name: 'Type a value' })).toHaveProperty('value', '');
});

test('100,000 pasted digits with a letter after them are kept as text at once', () => {
  const text = `${'1'.repeat(100_000)}x`;
  const start = performance.now();

  expect(readAnything(text)).toBe(text);

  expect(performance.now() - start).toBeLessThan(500);
});
