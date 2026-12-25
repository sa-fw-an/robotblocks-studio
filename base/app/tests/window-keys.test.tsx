// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DialogBox, defineBlock } from '@rbs/plugin-api';
import type { SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { addSwim, messagesDelivered, SEA_CONTENTS } from './test-base';
import { CLOSED_SETTING } from '../src/window/palette-bar-shown';
import { showWindow } from './window-setup';
import { addTextField } from './window-fakes';
import { addStart, SEA_WITH_PIECES } from './sea-pieces';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

const KEY_READER = defineBlock({
  name: 'key',
  palette: 'waves',
  shape: 'value',
  gives: 'text',
  readsKeys: true,
  run: () => '',
});

async function showKeyGame() {
  const shown = await showWindow({
    contents: { ...SEA_WITH_PIECES, blocks: [...(SEA_CONTENTS.blocks ?? []), KEY_READER] },
  });
  const heard: SentMessage[] = [];
  shown.kernel.messages.on('app.keyPressed', (message) => heard.push(message));
  await act(async () => {
    shown.project.apply(addStart('b1'));
    shown.project.apply({
      label: 'Add key',
      source: 'user',
      changes: [
        { kind: 'addBlock', id: 'k1', block: { name: 'sea.key' } },
        { kind: 'addStack', index: 1, stack: { top: 'k1', x: 0, y: 100 } },
      ],
      focus: ['k1'],
    });
    await messagesDelivered();
  });
  return { ...shown, heard };
}

test('while a program that reads keys runs, Space goes to the program and Esc still stops', async () => {
  const { calls, heard } = await showKeyGame();

  await act(async () => {
    fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    await messagesDelivered();
  });
  fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
  await messagesDelivered();
  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play']);
  expect(heard).toEqual([{ name: 'app.keyPressed', data: { key: ' ', code: 'Space' } }]);

  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play', 'stop']);
});

test('while a program that reads keys runs, Space on the Play button does not play again', async () => {
  const { calls } = await showKeyGame();
  await act(async () => {
    fireEvent.keyDown(document.body, { key: ' ' });
    await messagesDelivered();
  });

  const wasNotPrevented = fireEvent.keyDown(screen.getByRole('button', { name: 'Play' }), {
    key: ' ',
  });

  expect(wasNotPrevented).toBe(false);
  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play']);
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

  fireEvent.keyDown(addTextField(), { key: ' ' });

  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('Ctrl+Z undoes the last edit step from anywhere, and Ctrl+Shift+Z redoes it', async () => {
  const { project } = await showWindowWithStart();

  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect(project.read().stacks).toEqual([]);
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: true });
  expect(project.read().stacks).toHaveLength(1);
});

test('Ctrl+Z works while a slider has the focus, but not in a text field', async () => {
  const { project } = await showWindowWithStart();
  const slider = addTextField();

  fireEvent.keyDown(slider, { key: 'z', ctrlKey: true });
  expect(project.read().stacks).toHaveLength(1);
  slider.setAttribute('type', 'range');
  fireEvent.keyDown(slider, { key: 'z', ctrlKey: true });
  expect(project.read().stacks).toEqual([]);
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
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Side panel' }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  expect(document.activeElement).toBe(screen.getByRole('main'));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Side panel' }));
});

test('arriving in the workspace with F6 says how many blocks it holds', async () => {
  const { announcer } = await showWindowWithStart();
  screen.getByRole('region', { name: 'Side panel' }).focus();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  await act(() => Promise.resolve());

  expect(document.activeElement).toBe(screen.getByRole('main', { name: 'Workspace' }));
  expect(announcer.read().polite).toBe('Workspace, 1 block');
});

test('F6 goes in the order toolbar, side panel, workspace, stage, status, then round again', async () => {
  await showWindowWithStart();
  const names: (string | null)[] = [];
  screen.getByRole('contentinfo').focus();

  for (let press = 0; press < 6; press++) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
    names.push(document.activeElement?.getAttribute('aria-label') ?? null);
  }

  expect(names).toEqual(['Toolbar', 'Side panel', 'Workspace', 'Stage', 'Status', 'Toolbar']);
});

test("Alt+R plays and Alt+S stops, read by the key's place so a Mac's Alt letters work", async () => {
  const { calls } = await showWindowWithStart();

  await act(async () => {
    fireEvent.keyDown(document.body, { key: '®', code: 'KeyR', altKey: true });
    await messagesDelivered();
  });
  fireEvent.keyDown(document.body, { key: 'ß', code: 'KeyS', altKey: true });

  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play', 'stop']);
});

test('Alt+H hides the blocks or shows them again', async () => {
  const presses: string[] = [];
  await showWindow({
    hideOrShowBlocks: () => {
      presses.push('hide or show');
    },
  });

  fireEvent.keyDown(document.body, { key: '˙', code: 'KeyH', altKey: true });

  expect(presses).toEqual(['hide or show']);
});

test('Alt+R does not play while typing in a text field', async () => {
  const { calls } = await showWindowWithStart();

  fireEvent.keyDown(addTextField(), { key: '®', code: 'KeyR', altKey: true });

  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('Shift+Space makes the stage fill the screen, and again puts it back, without playing', async () => {
  const { calls } = await showWindowWithStart();
  const stage = screen.getByRole('region', { name: 'Stage' });

  act(() => {
    fireEvent.keyDown(document.body, { key: ' ', code: 'Space', shiftKey: true });
  });
  expect(stage.dataset.mode).toBe('full');
  act(() => {
    fireEvent.keyDown(document.body, { key: ' ', code: 'Space', shiftKey: true });
  });

  expect(stage.dataset.mode).toBe('card');
  expect(calls.map((call) => call[0])).not.toContain('play');
});

test('F6 passes over a space that is out of sight or blocked', async () => {
  await showWindowWithStart();
  const sidePanel = screen.getByRole('region', { name: 'Side panel' });
  // As a phone's CSS hides its closed drawer, and as a minimized tool window is blocked.
  sidePanel.style.display = 'none';
  screen.getByRole('region', { name: 'Stage' }).inert = true;
  screen.getByRole('banner').focus();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  expect(document.activeElement).toBe(screen.getByRole('main'));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'F6' });
  expect(document.activeElement).toBe(screen.getByRole('contentinfo'));
});

test('a held key acts once, but a held Ctrl+Z goes on undoing', async () => {
  const { calls, project } = await showWindowWithStart();
  await act(async () => {
    project.apply(addSwim('b2'));
    await messagesDelivered();
  });

  await act(async () => {
    fireEvent.keyDown(document.body, { key: ' ' });
    await messagesDelivered();
  });
  fireEvent.keyDown(document.body, { key: ' ', repeat: true });
  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'play']);

  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, repeat: true });
  expect(project.read().stacks).toEqual([]);
});

test('on a phone, Ctrl+B leaves the side panel of a bigger window as it was', async () => {
  fakePhoneScreen();
  const { userSettings } = await showWindow();

  fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });

  expect(userSettings.read()[CLOSED_SETTING]).toBeUndefined();
});

test('a key that plays with no Start block shows why nothing plays, as the Play button does', async () => {
  const { announcer } = await showWindow();

  fireEvent.keyDown(document.body, { key: ' ' });

  expect(await screen.findByText('Play needs a Start block.')).toBeTruthy();
  await waitFor(() => {
    expect(announcer.read().polite).toBe('Play needs a Start block.');
  });
});

const QUESTION = 'Sure?';

test('behind a dialog box only the key for Stop works', async () => {
  const { calls } = await showWindowWithStart();
  render(
    <DialogBox role="dialog" title={QUESTION} confirm={{ words: 'OK', press: () => undefined }}>
      {null}
    </DialogBox>,
  );

  fireEvent.keyDown(document.body, { key: ' ' });
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', altKey: true });

  expect(calls.map((call) => call[0])).toEqual(['setSlow', 'stop']);
});
