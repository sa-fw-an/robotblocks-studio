// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { revealTheme } from '../src/window/theme-reveal';

const EXPAND_CLASS = 'rbs-theme-expand';
const CONTRACT_CLASS = 'rbs-theme-contract';

// The classes on the page while the swap runs, inside the view transition.
let classesDuringSwap: string[] = [];

// Pretends the browser has view transitions and that the device prefers a dark theme.
beforeEach(() => {
  classesDuringSwap = [];
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)',
  }));
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: (swap: () => void) => {
      classesDuringSwap = [...document.documentElement.classList];
      swap();
      return { finished: Promise.resolve() };
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'startViewTransition');
  document.documentElement.className = '';
});

test('when the swap fails, the reveal is still cleared, so animations are not left paused', async () => {
  const swap = () => {
    throw new Error('The theme could not change');
  };

  await expect(revealTheme(document.body, 'dark', swap)).rejects.toThrow();

  expect(document.documentElement.classList.contains(EXPAND_CLASS)).toBe(false);
});

test('choosing Light shrinks the circle', async () => {
  await revealTheme(document.body, 'light', () => undefined);

  expect(classesDuringSwap).toContain(CONTRACT_CLASS);
});

test('choosing Follow system grows the circle when the device prefers dark', async () => {
  await revealTheme(document.body, 'system', () => undefined);

  expect(classesDuringSwap).toContain(EXPAND_CLASS);
});

test('choosing Follow system shrinks the circle when the device prefers light', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));

  await revealTheme(document.body, 'system', () => undefined);

  expect(classesDuringSwap).toContain(CONTRACT_CLASS);
});
