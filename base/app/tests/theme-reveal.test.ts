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

  await expect(revealTheme(document.body, 'dark', swap)).rejects.toThrow(
    'The theme could not change',
  );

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

test("the circle's middle is the pressed control's middle, in percent of the window", async () => {
  vi.stubGlobal('innerWidth', 1000);
  vi.stubGlobal('innerHeight', 500);
  const control = document.createElement('label');
  control.getBoundingClientRect = () => DOMRect.fromRect({ x: 100, y: 40, width: 60, height: 20 });
  let origin: string[] = [];
  const swap = () => {
    const page = getComputedStyle(document.documentElement);
    origin = ['--rbs-reveal-x', '--rbs-reveal-y'].map((name) => page.getPropertyValue(name));
  };

  await revealTheme(control, 'dark', swap);

  expect(origin).toEqual(['13%', '10%']);
});

test("the circle's radius reaches the window's farthest corner", async () => {
  vi.stubGlobal('innerWidth', 1000);
  vi.stubGlobal('innerHeight', 1000);
  const control = document.createElement('label');
  control.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 0, height: 0 });
  let radius = '';
  const swap = () => {
    radius = document.documentElement.style.getPropertyValue('--rbs-reveal-radius');
  };

  await revealTheme(control, 'dark', swap);

  // From a corner, the far corner is the whole diagonal, which is √2 times the % base (the diagonal ÷ √2).
  expect(parseFloat(radius)).toBeCloseTo(100 * Math.SQRT2);
});

test('with reduced motion the theme swaps at once, with no circle', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
  }));
  let isSwapped = false;

  void revealTheme(document.body, 'dark', () => {
    isSwapped = true;
  });

  expect(isSwapped).toBe(true);
  expect(classesDuringSwap).toEqual([]);
});

test('without view transitions the colours fade into the new theme, then the fade is cleared', () => {
  vi.useFakeTimers();
  Reflect.deleteProperty(document, 'startViewTransition');
  let classes: string[] = [];

  void revealTheme(document.body, 'dark', () => {
    classes = [...document.documentElement.classList];
  });
  vi.runAllTimers();
  vi.useRealTimers();

  expect(classes).toEqual(['rbs-theme-fade']);
  expect(document.documentElement.classList.contains('rbs-theme-fade')).toBe(false);
});

test('choosing Follow system shrinks the circle when the device prefers light', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));

  await revealTheme(document.body, 'system', () => undefined);

  expect(classesDuringSwap).toContain(CONTRACT_CLASS);
});
