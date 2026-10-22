// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

function nextFrame(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => {
      resolve();
    }),
  );
}

test('the window asks the engine to show due drawings on every screen frame', async () => {
  const shown = await showWindow();
  const before = shown.drawings.shown;

  await act(nextFrame);
  await act(nextFrame);

  expect(shown.drawings.shown).toBeGreaterThanOrEqual(before + 2);
});

test('due drawings keep showing after the run finishes', async () => {
  const shown = await showWindow();
  shown.finish();
  const afterFinish = shown.drawings.shown;

  await act(nextFrame);
  await act(nextFrame);

  expect(shown.drawings.shown).toBeGreaterThanOrEqual(afterFinish + 2);
});

test('the screen frames stop when the window closes', async () => {
  const shown = await showWindow();
  cleanup();
  const afterClose = shown.drawings.shown;

  await nextFrame();
  await nextFrame();

  expect(shown.drawings.shown).toBe(afterClose);
});
