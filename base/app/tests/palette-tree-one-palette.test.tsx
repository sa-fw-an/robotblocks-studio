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

test('a plugin with one palette shows only the palette row, at the top level, with its blocks', async () => {
  await mountOnePalette();

  expect(screen.queryByRole('treeitem', { name: 'Toys' })).toBeNull();
  expect(row('Moves').getAttribute('aria-level')).toBe('1');
  expect(row('Moves').getAttribute('aria-expanded')).toBe('true');
  expect(rows()[1]?.getAttribute('aria-level')).toBe('2');
});

test('a saved open row for the plugin of a lone palette changes nothing', async () => {
  await mountOnePalette(['plugin:toy']);

  expect(rows()).toEqual([row('Moves')]);
  expect(row('Moves').getAttribute('aria-expanded')).toBe('false');
});

test('left on a closed lone palette row stays there, as no plugin row sits above it', async () => {
  await mountOnePalette(['plugin:toy']);
  row('Moves').focus();

  fireEvent.keyDown(row('Moves'), { key: 'ArrowLeft' });

  expect(document.activeElement).toBe(row('Moves'));
});

test('a search that finds blocks in one palette of a plugin shows that palette at the top level', async () => {
  await mountEditor(makeToyProject({}, []));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'sum' },
  });

  const results = screen.getByRole('tree', { name: 'Search results' });
  expect(within(results).queryByRole('treeitem', { name: 'Toys' })).toBeNull();
  const sums = within(results).getByRole('treeitem', { name: 'Sums' });
  expect(sums.getAttribute('aria-level')).toBe('1');
});
