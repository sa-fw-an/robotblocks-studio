// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showModeWheel } from './show-mode-wheel';

afterEach(cleanup);

const SET_KEY_DORIAN = {
  id: 'b2',
  block: { name: 'music.set-key', slots: { key: 'C', mode: 'dorian' } },
};

test('a set-key block inside the tool block picks the mode the wheel starts from', async () => {
  await showModeWheel([SET_KEY_DORIAN]);

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain('dorian');
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('false');
});

test('with no setup and nothing saved, the wheel starts from major', async () => {
  await showModeWheel();

  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('true');
});

test('turning a step on plays it, marks unsaved work and keeps the steps in this browser', async () => {
  const record = await showModeWheel();

  fireEvent.click(screen.getByRole('checkbox', { name: 'do♯' }));

  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  expect(record.played).toHaveLength(1);
  expect(record.unsavedWork).toEqual([true]);
  expect(record.saved.at(-1)).toEqual([
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    false,
    true,
  ]);
});

test('pressing the tonic, which always stays in, changes nothing: no Undo and no unsaved work', async () => {
  const record = await showModeWheel();

  fireEvent.click(screen.getByRole('checkbox', { name: 'do' }));

  expect(screen.getByRole('button', { name: 'Undo' })).toHaveProperty('disabled', true);
  expect(record.unsavedWork).toEqual([]);
});

test('Undo takes back the last change on the wheel', async () => {
  await showModeWheel();
  fireEvent.click(screen.getByRole('button', { name: 'Invert' }));

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain('major');
});

test('"Every tool that writes blocks undoes in one step": Make blocks writes one define-mode block in one edit step', async () => {
  const record = await showModeWheel([SET_KEY_DORIAN]);
  fireEvent.change(screen.getByRole('textbox', { name: 'Mode name' }), {
    target: { value: 'mine' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('mode-wheel.steps.makeMode');
  const [defineMode] = record.written[0] ?? [];
  expect(defineMode?.name).toBe('music.define-mode');
  expect(defineMode?.slots).toEqual({ name: 'mine' });
  expect(defineMode?.inside?.do?.map((pitch) => pitch.slots?.pitch)).toEqual([
    { name: 'C', octave: 4 },
    { name: 'D', octave: 4 },
    { name: 'D#', octave: 4 },
    { name: 'F', octave: 4 },
    { name: 'G', octave: 4 },
    { name: 'A', octave: 4 },
    { name: 'A#', octave: 4 },
  ]);
  expect(record.unsavedWork.at(-1)).toBe(false);
});

test('picking a named mode from the list sets the wheel to it, and Undo takes it back', async () => {
  await showModeWheel();

  fireEvent.change(screen.getByRole('combobox', { name: 'Load a mode' }), {
    target: { value: 'hirajoshi' },
  });

  expect(screen.getByRole('group', { name: 'Steps in the mode' }).textContent).toContain(
    'hirajoshi',
  );
  expect(screen.getByRole('checkbox', { name: 'do♯' }).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByRole('checkbox', { name: 'mi' }).getAttribute('aria-checked')).toBe('true');
});
