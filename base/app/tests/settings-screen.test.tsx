// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

test('"Settings screen shows base + plugin sections"', async () => {
  await showWindow();

  const dialog = openSettings();

  const sections = within(dialog).getByRole('navigation');
  expect(within(sections).getByRole('button', { name: 'General' })).toBeTruthy();
  expect(within(sections).getByRole('button', { name: 'Look and size' })).toBeTruthy();
  expect(within(sections).getByRole('button', { name: 'Sea' })).toBeTruthy();
});

test('each Settings section shows its icon before its name', async () => {
  await showWindow();

  const sections = within(openSettings()).getByRole('navigation');

  const icons = within(sections)
    .getAllByRole('button')
    .map((button) => button.querySelector('svg.rbs-icon')?.getAttribute('class'));
  expect(icons).toEqual([
    'rbs-icon rbs-icon-file',
    'rbs-icon rbs-icon-slider',
    'rbs-icon rbs-icon-eye',
    'rbs-icon rbs-icon-wave',
  ]);
});

test('a settings search that finds nothing says so under the settings icon', async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'zzz' } });

  const empty = within(dialog).getByText('No settings match your search.');
  expect(empty.querySelector('svg.rbs-icon-settings')).not.toBeNull();
});

test('picking a theme changes it at once and stores it for this user', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  fireEvent.click(within(dialog).getByRole('radio', { name: 'Dark' }));

  expect(written).toEqual([['app.theme', 'dark']]);
  expect(within(dialog).getByRole('radio', { name: 'Dark' })).toHaveProperty('checked', true);
});

test('a plugin user setting shows its name, its help line and where it is kept', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));

  fireEvent.click(within(dialog).getByRole('switch', { name: 'Calm' }));

  expect(within(dialog).getByText('You')).toBeTruthy();
  expect(written).toEqual([['sea.calm', true]]);
});

test('a project setting shows its value from the project, tagged "This project"', async () => {
  await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));

  const depth = within(dialog).getByRole('spinbutton', { name: 'Depth' });

  expect(depth).toHaveProperty('value', '3');
  expect(within(dialog).getByText('This project')).toBeTruthy();
  expect(within(dialog).getByText('How deep the sea is.')).toBeTruthy();
});

test('a slow speed outside 0.1 to 2 seconds is not kept', async () => {
  const { written } = await showWindow();
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'General' }));

  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Slow speed' }), {
    target: { value: '9' },
  });
  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Slow speed' }), {
    target: { value: '1.5' },
  });

  expect(written).toEqual([['app.slowSpeed', 1.5]]);
});

test('"Reset to defaults" puts the section back to its defaults', async () => {
  const { written } = await showWindow({ stored: { 'app.theme': 'dark' } });
  const dialog = openSettings();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset to defaults' }));

  expect(written).toContainEqual(['app.theme', 'light']);
  expect(within(dialog).getByRole('radio', { name: 'Light' })).toHaveProperty('checked', true);
});

test('the search box finds settings in every section', async () => {
  await showWindow();
  const dialog = openSettings();

  fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'deep' } });

  expect(within(dialog).getByRole('spinbutton', { name: 'Depth' })).toBeTruthy();
  expect(within(dialog).queryByRole('spinbutton', { name: 'Slow speed' })).toBeNull();
});

test('Esc closes the settings and focus goes back to the Settings button', async () => {
  const { calls } = await showWindow();
  const button = screen.getByRole('button', { name: 'Settings' });
  button.focus();
  const dialog = openSettings();

  fireEvent.keyDown(within(dialog).getByRole('searchbox'), { key: 'Escape' });

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(calls.map((call) => call[0])).not.toContain('stop');
});

test('"Stop works from a dialog": the settings screen leaves Stop pressable', async () => {
  const { calls } = await showWindow();
  openSettings();

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(calls).toContainEqual(['stop']);
});
