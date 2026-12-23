// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { splitKeys } from '../src/window/shortcut-list';
import { ShortcutsDialog } from '../src/window/ShortcutsDialog';
import { WindowRoot } from '../src/window/WindowCover';

afterEach(cleanup);

const NO_SHORTCUTS = new Map<string, ShortcutDefinition>();

function showShortcuts(shortcuts = NO_SHORTCUTS) {
  render(
    <WindowRoot>
      <ShortcutsDialog
        findText={makeFindText({}, english)}
        shortcuts={shortcuts}
        close={() => undefined}
      />
    </WindowRoot>,
  );
}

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
  showShortcuts();

  const redoRow = screen.getByRole('row', { name: /Redo/ });
  const chips = [...redoRow.querySelectorAll('kbd')].map((chip) => chip.textContent);
  expect(chips).toEqual(['Ctrl/Cmd', 'Shift', 'Z', 'Ctrl', 'Y']);
});

test('Keyboard shortcuts lists Ctrl/Cmd+S to save to a file and Ctrl/Cmd+O to open one', () => {
  showShortcuts();

  const save = screen.getByRole('row', { name: /Download a file/ });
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

test('Keyboard shortcuts lists Alt+R, Alt+S, Shift+Space, Page Up, End and Shift+arrows', () => {
  showShortcuts();

  const keysOf = (name: RegExp) =>
    [...screen.getByRole('row', { name }).querySelectorAll('kbd')].map((chip) => chip.textContent);
  expect(keysOf(/^Alt R Play/)).toEqual(['Alt', 'R']);
  expect(keysOf(/^Alt S Stop/)).toEqual(['Alt', 'S']);
  expect(keysOf(/stage fill the screen/)).toEqual(['Shift', 'Space']);
  expect(keysOf(/view up or down/)).toEqual(['Page Up', 'Page Down']);
  expect(keysOf(/bottom of the workspace/)).toEqual(['End']);
  expect(keysOf(/selected stacks/)).toEqual(['Shift', 'Arrow keys']);
});

test("a plugin's shortcut is listed with its own words, after the base's", () => {
  const splash = {
    name: 'splash',
    keys: 'Alt+W',
    text: 'window.shortcuts.rows.undo',
    run: () => undefined,
  };
  showShortcuts(new Map([['sea.splash', splash]]));

  const table = screen.getByRole('table', { name: english.window.shortcuts.groups.plugins });
  expect(table.querySelectorAll('tbody tr')).toHaveLength(1);
});

test("a plugin's shortcut on a key the base uses is not listed", () => {
  const taken = {
    name: 'taken',
    keys: 'Alt+R',
    text: 'window.shortcuts.rows.undo',
    run: () => undefined,
  };
  showShortcuts(new Map([['sea.taken', taken]]));

  expect(screen.queryByRole('table', { name: english.window.shortcuts.groups.plugins })).toBeNull();
});
