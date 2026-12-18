// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ONE_CLEAR = makeProject({ b1: { name: 'turtle.clear' } }, ['b1']);

async function typeCode(text: string) {
  await showCode(ONE_CLEAR);
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Code to make into blocks' }), {
    target: { value: text },
  });
}

test('a problem in the typed code shows with its line once typing pauses', async () => {
  await typeCode('async function a(mouse) {\n  await mouse.fly(3);\n}');

  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(screen.getByRole('status').textContent).toBe(
    "Line 2: “mouse.fly” isn't a block the code view knows.",
  );
});

test('the typed code is not read while typing goes on', async () => {
  await typeCode('async function a(mouse) {\n  await mouse.fly(3);\n}');

  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getByRole('status').textContent).toBe('Edit the code, then press Make blocks.');
});

test('code that reads cleanly shows no problem', async () => {
  await typeCode('async function a(mouse) {\n  await mouse.penUp();\n}');

  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(screen.getByRole('status').textContent).toBe('Edit the code, then press Make blocks.');
});
