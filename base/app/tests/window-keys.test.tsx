// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { messagesDelivered } from './test-base';
import { addStart, showWindow } from './window-setup';

afterEach(cleanup);

async function showWindowWithStart() {
  const shown = await showWindow();
  await act(async () => {
    shown.project.apply(addStart('b1'));
    await messagesDelivered();
  });
  return shown;
}

test('"Space (when not typing)" plays, and Space again stops', async () => {
  const { calls } = await showWindowWithStart();

  await act(async () => {
    fireEvent.keyDown(document.body, { key: ' ' });
    await messagesDelivered();
  });
  fireEvent.keyDown(document.body, { key: ' ' });

  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play', 'stop']);
});

test('Space on a focused button presses that button instead of playing', async () => {
  const { calls } = await showWindowWithStart();

  fireEvent.keyDown(screen.getByRole('button', { name: 'Slow' }), { key: ' ' });

  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('Ctrl+Enter plays and Esc stops', async () => {
  const { calls } = await showWindowWithStart();

  await act(async () => {
    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    await messagesDelivered();
  });
  fireEvent.keyDown(document.body, { key: 'Escape' });

  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play', 'stop']);
});

test('shortcuts never fire while typing in a text field', async () => {
  const { calls } = await showWindowWithStart();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Search settings' }), { key: ' ' });

  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('Ctrl+Z undoes the last edit step from anywhere, and Ctrl+Shift+Z redoes it', async () => {
  const { project } = await showWindowWithStart();

  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect(project.read().stacks).toEqual([]);
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: true });
  expect(project.read().stacks).toHaveLength(1);
});

test('a key another part already used does nothing in the window', async () => {
  const { calls } = await showWindowWithStart();
  const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
  event.preventDefault();

  document.body.dispatchEvent(event);

  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('F6 moves to the next space and Shift+F6 to the one before', async () => {
  await showWindowWithStart();
  screen.getByRole('banner').focus();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Palettes' }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  expect(document.activeElement).toBe(screen.getByRole('main'));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Palettes' }));
});

test('arriving in the workspace with F6 says how many blocks it holds', async () => {
  const { announcer } = await showWindowWithStart();
  screen.getByRole('region', { name: 'Palettes' }).focus();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  await act(() => Promise.resolve());

  expect(document.activeElement).toBe(screen.getByRole('main', { name: 'Workspace' }));
  expect(announcer.read().polite).toBe('Workspace, 1 block');
});

test('F6 goes in the order toolbar, palettes, workspace, stage, panels, status, then round again', async () => {
  await showWindowWithStart();
  const names: (string | null)[] = [];
  screen.getByRole('contentinfo').focus();

  for (let press = 0; press < 7; press++) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
    names.push(document.activeElement?.getAttribute('aria-label') ?? null);
  }

  expect(names).toEqual([
    'Toolbar',
    'Palettes',
    'Workspace',
    'Stage',
    'Panels',
    'Status',
    'Toolbar',
  ]);
});
