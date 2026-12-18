// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { listUsableShortcuts, readShortcutPlace } from '../src/window/plugin-shortcuts';
import { messagesDelivered } from './test-base';
import { showWindow } from './window-setup';
import { addStart, SEA_WITH_PIECES } from './sea-pieces';

afterEach(cleanup);

function makeShortcut(name: string, keys: string, ran: string[] = []): ShortcutDefinition {
  return { name, keys, text: `sea.${name}`, run: () => ran.push(name) };
}

async function showWindowWithShortcuts(shortcuts: ShortcutDefinition[]) {
  const shown = await showWindow({ contents: { ...SEA_WITH_PIECES, shortcuts } });
  await act(async () => {
    shown.project.apply(addStart('b1'));
    await messagesDelivered();
  });
  return shown;
}

test("a plugin's Alt shortcut runs, read by the key's place so a Mac's Alt letters work", async () => {
  const ran: string[] = [];
  await showWindowWithShortcuts([makeShortcut('splash', 'Alt+W', ran)]);

  fireEvent.keyDown(document.body, { key: '∑', code: 'KeyW', altKey: true });

  expect(ran).toEqual(['splash']);
});

test("a plugin's shortcut does nothing while typing in a text field", async () => {
  const ran: string[] = [];
  await showWindowWithShortcuts([makeShortcut('splash', 'Alt+W', ran)]);
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Search settings' }), {
    key: '∑',
    code: 'KeyW',
    altKey: true,
  });

  expect(ran).toEqual([]);
});

test('on a key the base uses, the base wins: Alt+R plays and the plugin shortcut does not run', async () => {
  const ran: string[] = [];
  const { calls } = await showWindowWithShortcuts([makeShortcut('taken', 'Alt+R', ran)]);

  fireEvent.keyDown(document.body, { key: '®', code: 'KeyR', altKey: true });

  expect(ran).toEqual([]);
  expect(calls.map((call) => call[0])).toContain('play');
});

test('Shift is part of the keys: Alt+Shift+W is not Alt+W', () => {
  expect(readShortcutPlace('Alt+Shift+W')).toEqual({ code: 'KeyW', isShift: true });
  expect(readShortcutPlace('Alt+7')).toEqual({ code: 'Digit7', isShift: false });
  expect(readShortcutPlace('Ctrl+W')).toBeUndefined();
});

test('a key given twice works only for the first, and badly written keys never work', () => {
  const shortcuts = new Map([
    ['sea.first', makeShortcut('first', 'Alt+W')],
    ['tide.second', makeShortcut('second', 'Alt+W')],
    ['tide.odd', makeShortcut('odd', 'W')],
  ]);

  expect(listUsableShortcuts(shortcuts).map((usable) => usable.fullName)).toEqual(['sea.first']);
});

test("a plugin's shortcut with an exporter saves with that exporter, as Export does", async () => {
  const made: string[] = [];
  const exporter = {
    name: 'waves',
    label: 'sea.waves',
    extension: 'txt',
    mimeType: 'text/plain',
    run: () => {
      made.push('waves');
      return Promise.resolve(undefined);
    },
  };
  const shortcut: ShortcutDefinition = {
    name: 'save',
    keys: 'Alt+W',
    text: 'sea.save',
    exporter: 'waves',
  };
  await showWindow({
    contents: { ...SEA_WITH_PIECES, exporters: [exporter], shortcuts: [shortcut] },
  });

  await act(async () => {
    fireEvent.keyDown(document.body, { key: '∑', code: 'KeyW', altKey: true });
    await messagesDelivered();
  });

  expect(made).toEqual(['waves']);
});
