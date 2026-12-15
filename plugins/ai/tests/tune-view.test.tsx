// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { TuneView } from '../tools/tune-view';
import { sentBody, serverAnswers } from './fake-server';
import { showTool } from './show-tool';
import { MELODY } from './test-project';

const TUNE = 'X:1\nT:Happy\nK:C\nC D E F |';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function wish(text: string) {
  fireEvent.change(screen.getByLabelText('What tune shall I make?'), { target: { value: text } });
  await act(async () => {
    screen.getByRole('button', { name: 'Send' }).click();
    await Promise.resolve();
  });
}

test('a wish makes a tune with its words, and Put it in my project adds it as one song', async () => {
  const fetchFake = serverAnswers({ abc: TUNE, answer: 'A happy one.' });
  const record = await showTool(TuneView, MELODY);

  await wish('a happy tune in C');
  await screen.findByText('A happy one.');
  act(() => {
    screen.getByRole('button', { name: 'Put it in my project' }).click();
  });

  expect(sentBody(fetchFake)).toEqual({
    messages: [{ role: 'learner', text: 'a happy tune in C' }],
  });
  expect(record.addedSongs).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe(
    'The tune is added as Start stacks. One undo takes it back.',
  );
});

test('a follow-up goes with the chat, the last tune inside the AI message', async () => {
  const fetchFake = serverAnswers({ abc: TUNE, answer: '' });
  await showTool(TuneView, MELODY);

  await wish('a happy tune');
  await screen.findByText('Here is your tune.');
  await wish('slower');
  await screen.findAllByText('Here is your tune.');

  expect(sentBody(fetchFake, 1)).toEqual({
    messages: [
      { role: 'learner', text: 'a happy tune' },
      { role: 'ai', text: `Here is your tune.\n\n${TUNE}` },
      { role: 'learner', text: 'slower' },
    ],
  });
});

test('Show the ABC shows the tune as text', async () => {
  serverAnswers({ abc: TUNE, answer: 'A happy one.' });
  await showTool(TuneView, MELODY);
  await wish('a happy tune');
  await screen.findByText('A happy one.');

  fireEvent.click(screen.getByRole('button', { name: 'Show the ABC' }));

  expect(screen.getByLabelText('The tune in ABC notation').textContent).toBe(TUNE);
});

test("a tune the ABC reader can't read is said in the reader's words, and nothing is added", async () => {
  serverAnswers({ abc: 'X:1\nnot a tune', answer: '' });
  const record = await showTool(TuneView, MELODY);

  await wish('a tune');
  await screen.findByText('Here is your tune.');
  act(() => {
    screen.getByRole('button', { name: 'Put it in my project' }).click();
  });

  expect(record.addedSongs).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe('the ABC reader says noTune');
});

test('Send is off until a wish is typed', async () => {
  await showTool(TuneView, MELODY);

  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});
