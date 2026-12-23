// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

const NOTICE = 'Something went wrong. If it keeps happening, reload the page.';

function shownWords(notifications: Awaited<ReturnType<typeof showWindow>>['notifications']) {
  return notifications.read().map((notification) => notification.words);
}

test('an error nothing caught shows an error notice', async () => {
  const { notifications } = await showWindow();

  act(() => {
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('lost') }));
  });

  expect(shownWords(notifications)).toEqual([NOTICE]);
});

test('a promise that failed with nobody waiting shows an error notice', async () => {
  const { notifications } = await showWindow();

  act(() => {
    window.dispatchEvent(new Event('unhandledrejection'));
  });

  expect(shownWords(notifications)).toEqual([NOTICE]);
});

test('the notice is left to the browser too: the error is not hidden from its console', async () => {
  await showWindow();
  const event = new ErrorEvent('error', { error: new Error('lost'), cancelable: true });

  act(() => {
    window.dispatchEvent(event);
  });

  expect(event.defaultPrevented).toBe(false);
});

test('an error event with no error, like a resize loop warning or "Script error.", shows nothing', async () => {
  const { notifications } = await showWindow();

  act(() => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' }));
  });

  expect(shownWords(notifications)).toEqual([]);
});
