// @vitest-environment happy-dom
import { act, cleanup, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { useHomeAddress } from '../src/window/home-address';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Each test starts at the plain address, with no Home entry.
beforeEach(() => {
  history.replaceState(null, '', '/');
});

function home(): HTMLElement | null {
  return screen.queryByRole('dialog', { name: 'Welcome back' });
}

test('opening Home from the toolbar gives it its own address, #home', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Home' }));

  expect(location.hash).toBe('#home');
  expect(history.state).toEqual({ isHomeEntry: true });
});

test('Home at the start of a visit is at #home, without a new history entry', async () => {
  const entries = history.length;

  await showWindow({ isHomeAtStart: true });

  expect(location.hash).toBe('#home');
  expect(history.length).toBe(entries);
});

test('going Back from Home shows the blocks again', async () => {
  await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));

  act(() => {
    history.replaceState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(home()).toBeNull();
});

test('going Forward to #home opens Home again', async () => {
  await showWindow();

  act(() => {
    history.replaceState(null, '', '/#home');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(home()).toBeTruthy();
});

test('closing Home that the visit started on takes #home off the address', async () => {
  await showWindow({ isHomeAtStart: true });
  expect(location.hash).toBe('#home');

  fireEvent.click(screen.getByRole('button', { name: 'Close Home' }));

  expect(home()).toBeNull();
  await waitFor(() => {
    expect(location.hash).toBe('');
  });
});

test('answering the first-visit picker leaves the address plain, so closing Home later shows the blocks', () => {
  const { rerender } = renderHook(({ isAtStart }) => useHomeAddress(isAtStart, () => {}), {
    initialProps: { isAtStart: false },
  });

  rerender({ isAtStart: true });

  expect(location.hash).toBe('');
});
