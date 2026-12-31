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

test('a "+" at the end of keys is the plus key itself', () => {
  expect(splitKeys('Ctrl/Cmd+Alt++, −')).toEqual([['Ctrl/Cmd', 'Alt', '+'], ['−']]);
});

test('Keyboard shortcuts shows each key as its own chip', () => {
  showShortcuts();

  const redoRow = screen.getByRole('row', { name: /Redo/ });
  const chips = [...redoRow.querySelectorAll('kbd')].map((chip) => chip.textContent);
  expect(chips).toEqual(['Ctrl/Cmd', 'Shift', 'Z', 'Ctrl', 'Y']);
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
