// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import { showWindow } from './window-setup';

afterEach(cleanup);

function searchFor(words: string): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const dialog = screen.getByRole('dialog', { name: 'Settings' });
  fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: words } });
  return dialog;
}

test('a setting found by search sits under its section, whose name opens that section', async () => {
  await showWindow();
  const dialog = searchFor('deep');
  const sectionName = within(dialog).getByRole('heading', { name: 'Sea' });

  fireEvent.click(within(sectionName).getByRole('button'));

  expect(within(dialog).getByRole('searchbox')).toHaveProperty('value', '');
  expect(within(dialog).getByRole('heading', { name: 'Sea', level: 3 })).toBeTruthy();
});

test('searching for a section name finds all its settings', async () => {
  await showWindow();

  const dialog = searchFor('look');

  expect(within(dialog).getByRole('group', { name: 'Theme' })).toBeTruthy();
  expect(within(dialog).getByRole('group', { name: 'Block size' })).toBeTruthy();
});

test('searching for "server" finds nothing: its address is not a setting', async () => {
  await showWindow();

  const dialog = searchFor('server');

  expect(within(dialog).getByText('No settings match your search.')).toBeTruthy();
});

test('a setting with no help line is not found by the words of its text key', async () => {
  await showWindow();

  const dialog = searchFor('sea.calm');

  expect(within(dialog).queryByRole('switch', { name: 'Calm' })).toBeNull();
});

test('no section is marked current while the search shows its results', async () => {
  await showWindow();

  const dialog = searchFor('deep');

  const current = within(dialog).getByRole('navigation').querySelectorAll('[aria-current="true"]');
  expect(current).toHaveLength(0);
});

test('Escape in a search box with words empties it and keeps Settings open', async () => {
  await showWindow();
  const dialog = searchFor('deep');

  fireEvent.keyDown(within(dialog).getByRole('searchbox'), { key: 'Escape' });

  expect(screen.getByRole('dialog', { name: 'Settings' })).toBe(dialog);
  expect(within(dialog).getByRole('searchbox')).toHaveProperty('value', '');
});

const TIDE: PluginInfo = {
  name: 'tide',
  version: 1,
  api: PLUGIN_API_VERSION,
  title: 'Tide',
  description: '',
  needs: [],
};

const TIDE_OFF = { info: TIDE, isOn: false, isInPreset: false };

test('a plugin found by its name, even one that is off, opens Blocks and tools at its switch', async () => {
  await showWindow({ switches: [TIDE_OFF] });
  const dialog = searchFor('tid');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Tide' }));

  const pluginSwitch = await within(dialog).findByRole('switch', { name: 'Tide' });
  await waitFor(() => {
    expect(document.activeElement).toBe(pluginSwitch);
  });
});

test('a plugin that is hidden is not found', async () => {
  await showWindow({ switches: [TIDE_OFF], hiddenPlugins: new Set(['tide']) });

  const dialog = searchFor('tid');

  expect(within(dialog).getByText('No settings match your search.')).toBeTruthy();
});
