// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { errorDetails } from '../src/window/error-details';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function errorWith(error: Error, stack: string): Error {
  error.stack = stack;
  return error;
}

test('the details hold the app version, the browser and where the code failed', () => {
  const error = errorWith(
    new TypeError("Cannot read properties of undefined (reading 'next')"),
    `TypeError: Cannot read properties of undefined (reading 'next')
    at findNext (https://site.example/studio/assets/index-3fa.js:1:2045)`,
  );

  expect(errorDetails(error, '4.5.6').split('\n')).toEqual([
    'RobotBlocks Studio 4.5.6',
    navigator.userAgent,
    "TypeError: Cannot read properties of undefined (reading 'next')",
    'at findNext (index-3fa.js:1:2045)',
  ]);
});

test('the details leave out a message that may quote the project, and folder names', () => {
  const error = errorWith(
    new Error('Holiday with Ana.png is over 20 MB'),
    `Error: Holiday with Ana.png is over 20 MB
store@file:///Users/ana/studio/index-3fa.js:1:77`,
  );

  const details = errorDetails(error, '4.5.6');

  expect(details).not.toMatch(/ana/i);
  expect(details).toContain('store@index-3fa.js:1:77');
});

async function failAndCopy() {
  const { notifications } = await showWindow();
  act(() => {
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('lost') }));
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy error details' }));
    await Promise.resolve();
  });
  return notifications.read().at(-1);
}

test('the failure notice copies the details and says so', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();

  const answer = await failAndCopy();

  expect(write.mock.calls[0]?.[0]).toContain('RobotBlocks Studio 4.5.6');
  expect(answer?.words).toBe('Error details copied. They hold nothing from your project.');
});

test('a browser that blocks the clipboard is told, not hidden', async () => {
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'));

  const answer = await failAndCopy();

  expect(answer?.kind).toBe('warning');
});
