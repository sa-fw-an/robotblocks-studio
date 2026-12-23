// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { makeNotificationStore } from '../src/notifications/notification-store';
import { Notifications } from '../src/notifications/Notifications';
import { showWindow } from './window-setup';

const findText = makeFindText({}, english);
// A button elsewhere in the window, which keeps the focus while notifications come.
const OTHER_BUTTON = 'Blocks';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function showNotifications() {
  const store = makeNotificationStore({ announce: () => undefined });
  render(
    <>
      <button type="button">{OTHER_BUTTON}</button>
      <Notifications store={store} findText={findText} />
    </>,
  );
  function notify(...notification: Parameters<typeof store.notify>): void {
    act(() => {
      store.notify(...notification);
    });
  }
  return { notify };
}

function cardOf(words: string): Element {
  const card = screen.getByText(words).closest('.rbs-notification');
  if (card === null) throw new Error(`No notification says ${words}`);
  return card;
}

function waitSeconds(seconds: number): void {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

test('a toast that waits for an answer stays until its button is pressed', () => {
  const { notify } = showNotifications();
  const letIn = vi.fn();
  const { signal } = new AbortController();

  notify({
    kind: 'info',
    words: 'Ben asks',
    action: { words: 'Let in', act: letIn },
    until: signal,
  });
  waitSeconds(60);
  fireEvent.click(screen.getByRole('button', { name: 'Let in' }));

  expect(letIn).toHaveBeenCalledOnce();
  expect(screen.queryByText('Ben asks')).toBeNull();
});

test('an info toast leaves by itself after 5 seconds', () => {
  const { notify } = showNotifications();

  notify({ kind: 'info', words: 'You are offline' });
  waitSeconds(4.9);
  expect(screen.queryByText('You are offline')).not.toBeNull();
  waitSeconds(0.2);

  expect(screen.queryByText('You are offline')).toBeNull();
});

test('a success toast leaves by itself after 3 seconds', () => {
  const { notify } = showNotifications();

  notify({ kind: 'success', words: 'Copied' });
  waitSeconds(3);

  expect(screen.queryByText('Copied')).toBeNull();
});

test('a toast waits while the pointer is on it, and takes its full time again once it leaves', () => {
  const { notify } = showNotifications();
  notify({ kind: 'info', words: 'You are offline' });
  const toast = cardOf('You are offline');

  fireEvent.pointerEnter(toast);
  waitSeconds(10);
  expect(screen.queryByText('You are offline')).not.toBeNull();
  fireEvent.pointerLeave(toast);
  waitSeconds(5);

  expect(screen.queryByText('You are offline')).toBeNull();
});

test('a warning banner stays until its close button is pressed', () => {
  const { notify } = showNotifications();

  notify({ kind: 'warning', words: 'Phrase Maker was turned off' });
  waitSeconds(60);
  expect(screen.queryByText('Phrase Maker was turned off')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));

  expect(screen.queryByText('Phrase Maker was turned off')).toBeNull();
});

test('an error banner shows a warning sign', () => {
  const { notify } = showNotifications();

  notify({ kind: 'error', words: 'We could not save' });

  expect(cardOf('We could not save').querySelector('.rbs-icon-alert')).not.toBeNull();
});

test('the same notification sent three times shows once, with ×3', () => {
  const { notify } = showNotifications();

  for (let sent = 0; sent < 3; sent += 1) notify({ kind: 'info', words: 'Too fast' });

  expect(screen.getAllByText(/Too fast/)).toHaveLength(1);
  expect(screen.getByText('×3')).toBeDefined();
});

test('a notification’s one action button does what it says', () => {
  const { notify } = showNotifications();
  const pressed: string[] = [];

  notify({
    kind: 'warning',
    words: 'Sea is off',
    action: { words: 'Turn back on', act: () => pressed.push('on') },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Turn back on' }));

  expect(pressed).toEqual(['on']);
});

test('notifications never take the focus and add no live region of their own', () => {
  const { notify } = showNotifications();
  const blocks = screen.getByRole('button', { name: OTHER_BUTTON });
  blocks.focus();

  notify({ kind: 'error', words: 'We could not save' });
  notify({ kind: 'info', words: 'You are offline' });

  expect(document.activeElement).toBe(blocks);
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a plugin’s api.notify shows its own words in a banner under the toolbar', async () => {
  const { kernel } = await showWindow();

  act(() => {
    kernel.apiFor('sea').notify('harbour', { kind: 'warning' });
  });

  const banner = screen.getByText('Harbour').closest('.rbs-banners');
  const toolbar = screen.getByRole('banner', { name: 'Toolbar' });
  expect(banner?.previousElementSibling).toBe(toolbar);
});

test("pressing a toast's action closes the toast, and a banner stays for another press", () => {
  const { notify } = showNotifications();
  const pressed: string[] = [];
  notify({
    kind: 'info',
    words: 'Ben asks',
    action: { words: 'Let in', act: () => pressed.push('in') },
  });
  notify({
    kind: 'warning',
    words: 'Full',
    action: { words: 'Save', act: () => pressed.push('save') },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Let in' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(pressed).toEqual(['in', 'save']);
  expect(screen.queryByText('Ben asks')).toBeNull();
  expect(screen.queryByText('Full')).not.toBeNull();
});
