// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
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

test('searching for "server" finds the server address under General', async () => {
  await showWindow();

  const dialog = searchFor('server');

  expect(within(dialog).getByRole('heading', { name: 'General' })).toBeTruthy();
  expect(within(dialog).getByRole('textbox', { name: 'Server address' })).toBeTruthy();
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
