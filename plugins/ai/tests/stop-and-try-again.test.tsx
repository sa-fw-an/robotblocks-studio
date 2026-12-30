// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswers, serverStaysSilent } from './fake-server';
import { showAsk } from './show-tool';
import { MELODY } from './test-project';

const BOX = 'Ask a question, or say what to make or change';
const STOPPED = 'You stopped this answer.';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function press(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
}

async function send(text: string) {
  fireEvent.change(screen.getByLabelText(BOX), { target: { value: text } });
  await press('Send');
}

test('Stop ends the call to the server, keeps the message and says it was stopped', async () => {
  const fetchFake = serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');

  await press('Stop the answer');

  expect(fetchFake.mock.calls[0]?.[1].signal?.aborted).toBe(true);
  expect(screen.getByText('Make a square')).toBeTruthy();
  expect(screen.getByText(STOPPED)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
});

test('Try again sends the stopped message again, and its answer takes the place of the words', async () => {
  serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');
  await press('Stop the answer');

  const fetchFake = serverAnswers({ answer: 'Here you go.' });
  await press('Try again');
  await screen.findByText('Here you go.');

  expect(sentBody(fetchFake)).toMatchObject({
    messages: [{ role: 'learner', text: 'Make a square' }],
  });
  expect(screen.queryByText(STOPPED)).toBeNull();
});

test('Edit the message puts the stopped words back in the box, before anything typed since', async () => {
  serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');
  fireEvent.change(screen.getByLabelText(BOX), { target: { value: 'In red' } });
  await press('Stop the answer');

  await press('Edit the message');

  expect(screen.getByLabelText(BOX)).toHaveProperty('value', 'Make a square\nIn red');
  expect(screen.queryByText(STOPPED)).toBeNull();
  expect(document.activeElement).toBe(screen.getByLabelText(BOX));
});

test('the second click of a double click on Send does not stop the answer', async () => {
  serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');

  fireEvent.click(screen.getByRole('button', { name: 'Stop the answer' }), { detail: 2 });

  expect(screen.queryByText(STOPPED)).toBeNull();
});

test('New chat works while the first message has no answer yet, and stops the call', async () => {
  const fetchFake = serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');

  await press('New chat');

  expect(fetchFake.mock.calls[0]?.[1].signal?.aborted).toBe(true);
  expect(screen.queryByText('Make a square')).toBeNull();
  expect(screen.getByRole('group', { name: 'Quick starts' })).toBeTruthy();
});

test('closing Ask stops the call', async () => {
  const fetchFake = serverStaysSilent();
  await showAsk(MELODY);
  await send('Make a square');

  cleanup();

  expect(fetchFake.mock.calls[0]?.[1].signal?.aborted).toBe(true);
});

test('a problem that asking again could mend offers Try again', async () => {
  serverAnswers({ error: 'provider-busy' }, 502);
  await showAsk(MELODY);

  await send('Make a square');

  expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
});

test('a server with too much to do says to wait, not that it did not answer', async () => {
  serverAnswers({ error: 'busy' }, 503);
  await showAsk(MELODY);

  await send('Make a square');

  expect(await screen.findByText(/busy right now/)).toBeTruthy();
});

test('a problem that asking again cannot mend, like a wrong key, offers no Try again', async () => {
  serverAnswers({ error: 'bad-key' }, 502);
  await showAsk(MELODY);

  await send('Make a square');
  await screen.findByText(/the server's key is wrong/);

  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});
