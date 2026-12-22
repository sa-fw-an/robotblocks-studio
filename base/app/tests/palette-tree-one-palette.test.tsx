// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PlainValue } from '@rbs/plugin-api';
import { AccessProvider } from '../src/access/access-provider';
import { makeAnnouncer } from '../src/access/announcer';
import { makeKeyboardParts } from '../src/editor/keyboard-parts';
import { PaletteBar } from '../src/editor/palette-bar';
import { mountEditor } from './editor-mount';
import { makeToyProject } from './editor-test-base';

afterEach(cleanup);

// The toy plugin, cut down to its Moves palette alone, in a palette bar of its own.
async function mountOnePalette(openRows?: PlainValue) {
  const { editor, userSettings } = await mountEditor(makeToyProject({}, []));
  cleanup();
  if (openRows !== undefined) await userSettings.change('app.paletteTree', openRows);
  const toys = editor.palettes.map((group) => ({ ...group, palettes: group.palettes.slice(0, 1) }));
  const onePalette = { ...editor, palettes: toys };
  render(
    <AccessProvider parts={makeKeyboardParts(onePalette, makeAnnouncer())}>
      <PaletteBar editor={onePalette} userSettings={userSettings} />
    </AccessProvider>,
  );
}

function rows(): HTMLElement[] {
  return within(screen.getByRole('tree', { name: 'Palettes' })).getAllByRole('treeitem');
}

function row(name: string): HTMLElement {
  return within(screen.getByRole('tree', { name: 'Palettes' })).getByRole('treeitem', { name });
}

test('a plugin with one palette still gets its own heading, with its palette and blocks under it', async () => {
  await mountOnePalette();

  expect(row('Toys').getAttribute('aria-level')).toBe('1');
  expect(row('Moves').getAttribute('aria-level')).toBe('2');
  expect(row('Moves').getAttribute('aria-expanded')).toBe('true');
  expect(rows()[2]?.getAttribute('aria-level')).toBe('3');
});

test('a closed heading of a lone palette hides the palette under it', async () => {
  await mountOnePalette([]);

  expect(rows()).toEqual([row('Toys')]);
  expect(row('Toys').getAttribute('aria-expanded')).toBe('false');
});

test('left on a closed lone palette row moves to its plugin heading', async () => {
  await mountOnePalette(['plugin:toy']);
  row('Moves').focus();

  fireEvent.keyDown(row('Moves'), { key: 'ArrowLeft' });

  expect(document.activeElement).toBe(row('Toys'));
});

test('a search that finds blocks in one palette of a plugin shows it under the plugin heading', async () => {
  await mountEditor(makeToyProject({}, []));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'sum' },
  });

  const results = screen.getByRole('tree', { name: 'Search results' });
  const toys = within(results).getByRole('treeitem', { name: 'Toys' });
  const sums = within(results).getByRole('treeitem', { name: 'Sums' });
  expect(toys.getAttribute('aria-level')).toBe('1');
  expect(sums.getAttribute('aria-level')).toBe('2');
});
