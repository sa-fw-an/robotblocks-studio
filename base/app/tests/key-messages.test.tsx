// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import type { SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { messagesDelivered } from './test-base';
import { showWindow } from './window-setup';

afterEach(cleanup);

async function hearKeys() {
  const shown = await showWindow();
  const heard: SentMessage[] = [];
  shown.kernel.messages.on('app.keyPressed', (message) => heard.push(message));
  shown.kernel.messages.on('app.keyReleased', (message) => heard.push(message));
  return heard;
}

test('a key nothing else uses goes to plugins as app.keyPressed and app.keyReleased', async () => {
  const heard = await hearKeys();

  fireEvent.keyDown(document.body, { key: 'a', code: 'KeyA' });
  fireEvent.keyUp(document.body, { key: 'a', code: 'KeyA' });
  await messagesDelivered();

  expect(heard).toEqual([
    { name: 'app.keyPressed', data: { key: 'a', code: 'KeyA' } },
    { name: 'app.keyReleased', data: { key: 'a', code: 'KeyA' } },
  ]);
});

test("a base shortcut, like Escape for Stop, is the window's and not news for plugins", async () => {
  const heard = await hearKeys();

  fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
  await messagesDelivered();

  expect(heard).toEqual([]);
});

test('typing in a text field, or a Ctrl shortcut, never reaches plugins', async () => {
  const heard = await hearKeys();
  const field = document.createElement('input');
  document.body.append(field);

  fireEvent.keyDown(field, { key: 'a', code: 'KeyA' });
  fireEvent.keyDown(document.body, { key: 'c', code: 'KeyC', ctrlKey: true });
  await messagesDelivered();

  expect(heard).toEqual([]);
  field.remove();
});
