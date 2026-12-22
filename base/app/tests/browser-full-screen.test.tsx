// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PlainValue } from '@rbs/plugin-api';
import { showWindow } from './window-setup';

// happy-dom has no full screen, so this stands in for the browser's.
let fullElement: Element | null = null;
let timesAsked = 0;

function becomeFull(element: Element | null): Promise<void> {
  fullElement = element;
  document.dispatchEvent(new Event('fullscreenchange'));
  return Promise.resolve();
}

function fakeFullScreen(isOffered: boolean): void {
  Object.defineProperties(document, {
    fullscreenEnabled: { configurable: true, get: () => isOffered },
    fullscreenElement: { configurable: true, get: () => fullElement },
    exitFullscreen: { configurable: true, value: () => becomeFull(null) },
  });
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    configurable: true,
    value: () => {
      timesAsked += 1;
      return becomeFull(document.documentElement);
    },
  });
}

beforeEach(() => {
  fullElement = null;
  timesAsked = 0;
  fakeFullScreen(true);
});

afterEach(cleanup);

function stageMode(): string | undefined {
  return screen.getByRole('region', { name: 'Stage' }).dataset.mode;
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

test('the stage takes the browser to full screen, and Back to window brings both back', async () => {
  await showWindow();

  press('Maximize the stage');
  expect(fullElement).toBe(document.documentElement);

  press('Back to window');
  expect(fullElement).toBeNull();
  expect(stageMode()).toBe('card');
});

test('when the browser leaves full screen by itself, the stage goes back to its window', async () => {
  await showWindow();
  press('Maximize the stage');

  act(() => {
    void becomeFull(null);
  });

  expect(stageMode()).toBe('card');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Maximize the stage' }));
});

test('with no full screen in the browser, the stage still fills the page', async () => {
  fakeFullScreen(false);
  await showWindow();

  press('Maximize the stage');

  expect(timesAsked).toBe(0);
  expect(stageMode()).toBe('full');
});

test('a stage remembered as full does not ask the browser, which needs a press first', async () => {
  await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'full' } } });

  expect(timesAsked).toBe(0);
  expect(stageMode()).toBe('full');
});

// A window whose layout can change, as a small window does when it grows to the whole screen.
function fakeResizableWindow() {
  let isSmall = true;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return isSmall && query === '(max-width: 1023px)';
    },
    addEventListener: (_name: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_name: string, listener: () => void) => listeners.delete(listener),
  }));
  return (small: boolean) => {
    act(() => {
      isSmall = small;
      for (const listener of listeners) listener();
    });
  };
}

test('a small window that turns into the desktop layout in full screen keeps its stage full, then goes back', async () => {
  const resize = fakeResizableWindow();
  const { userSettings } = await showWindow();
  const modeIn = (size: string): PlainValue | undefined =>
    userSettings.read()[`app.stageCard.${size}`];
  press('Maximize the stage');

  resize(false);
  expect(stageMode()).toBe('full');
  expect(fullElement).toBe(document.documentElement);

  press('Back to window');
  resize(true);
  vi.unstubAllGlobals();

  expect(stageMode()).toBe('card');
  expect(modeIn('tablet')).toEqual({ mode: 'card' });
  expect(modeIn('desktop')).toEqual({ mode: 'card' });
});
