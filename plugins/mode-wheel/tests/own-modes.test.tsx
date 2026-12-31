// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainValue } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { showModeWheel } from './show-mode-wheel';

afterEach(cleanup);

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function isStepOn(name: string): boolean {
  return screen.getByRole('checkbox', { name }).getAttribute('aria-checked') === 'true';
}

function saveAs(name: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Mode name' }), { target: { value: name } });
  press('Save mode');
}

test('a saved mode is there in the next project, and its name puts it back on the wheel', async () => {
  const record = await showModeWheel();
  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));
  saveAs('My mode');
  const inBrowser = record.saved.at(-1);
  cleanup();

  await showModeWheel([], inBrowser);
  press('minor');
  expect(isStepOn('do♯')).toBe(false);
  press('My mode');

  expect(isStepOn('do♯')).toBe(true);
  expect(screen.getByRole('status').textContent).toContain('My mode');
});

test('turning a step later keeps the saved modes', async () => {
  const record = await showModeWheel();
  saveAs('My mode');

  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));

  expect(record.saved.at(-1)).toMatchObject({ ownModes: [{ name: 'My mode' }] });
});

test('saving under a name that is taken says Replace and leaves one mode of that name', async () => {
  await showModeWheel();
  saveAs('My mode');
  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));

  press('Replace');

  expect(screen.getAllByRole('button', { name: 'My mode' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'My mode' }).getAttribute('aria-pressed')).toBe('true');
});

test('a deleted mode can be put back', async () => {
  await showModeWheel();
  saveAs('My mode');

  press('Delete My mode');
  expect(screen.queryByRole('button', { name: 'My mode' })).toBeNull();
  press('Put it back');

  expect(screen.getByRole('button', { name: 'My mode' })).toBeTruthy();
});

test('Put it back goes away when another mode takes the deleted name', async () => {
  await showModeWheel();
  saveAs('My mode');
  press('Delete My mode');
  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));

  saveAs('My mode');

  expect(screen.queryByRole('button', { name: 'Put it back' })).toBeNull();
});

test('kept data that is not a mode is left out', async () => {
  const major = [true, false, true, false, true, true, false, true, false, true, false, true];
  const ownModes: PlainValue = [
    { name: 'Good', steps: major, tuning: '' },
    { name: 'Bad', steps: 'x' },
    3,
  ];

  await showModeWheel([], { steps: major, tuning: '', ownModes });

  expect(screen.getByRole('button', { name: 'Good' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Bad' })).toBeNull();
});

test('a mode name with dollar signs or marks in it shows as typed', async () => {
  await showModeWheel();
  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));
  saveAs('A$&B {count}');

  expect(screen.getByRole('status').textContent).toContain('A$&B {count}');
  press('Delete A$&B {count}');

  expect(screen.getByText('Deleted A$&B {count}.')).not.toBeNull();
});
