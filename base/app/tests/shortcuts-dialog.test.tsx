// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { splitKeys } from '../src/window/shortcut-list';
import { ShortcutsDialog } from '../src/window/ShortcutsDialog';

afterEach(cleanup);

test('keys split into one chip per key, and choices split at commas', () => {
  expect(splitKeys('Ctrl/Cmd+Shift+Z, Ctrl+Y')).toEqual([
    ['Ctrl/Cmd', 'Shift', 'Z'],
    ['Ctrl', 'Y'],
  ]);
});

test('a "+" at the end of keys is the plus key itself', () => {
  expect(splitKeys('Ctrl/Cmd+Alt++, −')).toEqual([['Ctrl/Cmd', 'Alt', '+'], ['−']]);
});

test('Keyboard shortcuts shows each key as its own chip', () => {
  render(<ShortcutsDialog findText={makeFindText({}, english)} close={() => undefined} />);

  const redoRow = screen.getByRole('row', { name: /Redo/ });
  const chips = [...redoRow.querySelectorAll('kbd')].map((chip) => chip.textContent);
  expect(chips).toEqual(['Ctrl/Cmd', 'Shift', 'Z', 'Ctrl', 'Y']);
});

test('Keyboard shortcuts lists Ctrl/Cmd+S to save to a file and Ctrl/Cmd+O to open one', () => {
  render(<ShortcutsDialog findText={makeFindText({}, english)} close={() => undefined} />);

  const save = screen.getByRole('row', { name: /Save to a file/ });
  const open = screen.getByRole('row', { name: /Open a file/ });
  expect([...save.querySelectorAll('kbd')].map((chip) => chip.textContent)).toEqual([
    'Ctrl/Cmd',
    'S',
  ]);
  expect([...open.querySelectorAll('kbd')].map((chip) => chip.textContent)).toEqual([
    'Ctrl/Cmd',
    'O',
  ]);
});
