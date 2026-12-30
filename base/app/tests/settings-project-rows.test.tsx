// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { SettingDefinition } from '@rbs/plugin-api';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(cleanup);

const CALM: SettingDefinition = {
  name: 'calm',
  label: 'sea.calm.label',
  scope: 'project',
  type: 'yes-no',
  default: false,
};

const DEPTH: SettingDefinition = {
  name: 'depth',
  label: 'sea.depth.label',
  scope: 'project',
  type: 'number',
  default: 3,
  rules: { min: 1, max: 10 },
};

function showSeaSettings(settings: SettingDefinition[]) {
  return showWindow({ contents: { ...SEA_WITH_PIECES, settings } });
}

function openSeaPage(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const dialog = screen.getByRole('dialog', { name: 'Settings' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sea' }));
  return dialog;
}

test('a project setting can be changed in Settings, and undo takes the change back', async () => {
  const { program, project } = await showSeaSettings([CALM]);
  const dialog = openSeaPage();

  fireEvent.click(within(dialog).getByRole('switch', { name: 'Calm' }));

  expect(program.read().settings).toEqual({ sea: { calm: true } });
  act(() => {
    project.undo();
  });
  expect(within(dialog).getByRole('switch', { name: 'Calm' })).toHaveProperty('checked', false);
});

test('only a setting kept in this project says where it is kept', async () => {
  const wide: SettingDefinition = { ...CALM, name: 'wide', label: 'sea.wide.label', scope: 'user' };
  await showSeaSettings([CALM, wide]);
  const dialog = openSeaPage();

  const rows = [...dialog.querySelectorAll('.rbs-setting-row')];

  expect(rows.map((row) => row.textContent.includes('This project'))).toEqual([true, false]);
  expect(within(dialog).queryByText('All projects')).toBeNull();
});

test('a typed project number is kept once, when its box is left', async () => {
  const { program } = await showSeaSettings([DEPTH]);
  const box = within(openSeaPage()).getByRole('spinbutton', { name: 'Depth' });

  fireEvent.change(box, { target: { value: '7' } });
  expect(program.read().settings).toEqual({});
  fireEvent.blur(box);

  expect(program.read().settings).toEqual({ sea: { depth: 7 } });
});

test('a number outside its limits is marked wrong, not kept, and the row says the limits', async () => {
  const { program } = await showSeaSettings([DEPTH]);
  const dialog = openSeaPage();
  const box = within(dialog).getByRole('spinbutton', { name: 'Depth' });

  fireEvent.change(box, { target: { value: '40' } });
  fireEvent.blur(box);

  expect(box.getAttribute('aria-invalid')).toBe('true');
  expect(program.read().settings).toEqual({});
  expect(within(dialog).getByText('From 1 to 10.')).toBeTruthy();
});

test('"Reset to defaults" clears the project settings too, in one step undo brings back', async () => {
  const { program, project } = await showSeaSettings([CALM]);
  const dialog = openSeaPage();
  fireEvent.click(within(dialog).getByRole('switch', { name: 'Calm' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset to defaults' }));

  expect(program.read().settings).toEqual({});
  act(() => {
    project.undo();
  });
  expect(program.read().settings).toEqual({ sea: { calm: true } });
});

test('"Reset to defaults" forgets the user\'s own values, so the preset\'s or the default show again', async () => {
  const { written } = await showWindow({ stored: { 'app.theme': 'dark' } });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const dialog = screen.getByRole('dialog', { name: 'Settings' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Look and size' }));

  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset to defaults' }));

  expect(written).toContainEqual(['app.theme', null]);
  expect(within(dialog).getByRole('radio', { name: 'Light' })).toHaveProperty('checked', true);
});

test("a project text its plugin can't read is marked wrong and not kept", async () => {
  const code: SettingDefinition = {
    name: 'depth',
    label: 'sea.depth.label',
    scope: 'project',
    type: 'text',
    default: '1/1',
    isReadable: (text) => text.includes('/'),
  };
  const { program } = await showSeaSettings([code]);
  const box = within(openSeaPage()).getByRole('textbox', { name: 'Depth' });

  fireEvent.change(box, { target: { value: 'banana' } });
  fireEvent.blur(box);
  expect(box.getAttribute('aria-invalid')).toBe('true');
  expect(program.read().settings).toEqual({});

  fireEvent.change(box, { target: { value: '3/2' } });
  fireEvent.blur(box);
  expect(box.getAttribute('aria-invalid')).toBe('false');
  expect(program.read().settings).toEqual({ sea: { depth: '3/2' } });
});
