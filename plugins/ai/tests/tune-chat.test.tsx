// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswers } from './fake-server';
import { showAsk } from './show-tool';
import { MELODY } from './test-project';

const TUNE = 'X:1\nT:Happy\nK:C\nC D E F |';
const PROJECT = { ...MELODY, blocks: { ...MELODY.blocks, t1: { name: 'ai.tune-maker' } } };

// Ask as the tune maker block opens it.
const showTuneMaker = () => showAsk(PROJECT, { openedFrom: 't1' });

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
  const record = await showTuneMaker();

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
  expect(screen.getByText('In your project. Undo takes it back.')).toBeTruthy();
});

test('a follow-up goes with the chat, the last tune inside the AI message', async () => {
  const fetchFake = serverAnswers({ abc: TUNE, answer: '' });
  await showTuneMaker();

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
  await showTuneMaker();
  await wish('a happy tune');
  await screen.findByText('A happy one.');

  fireEvent.click(screen.getByRole('button', { name: 'Show the ABC' }));

  expect(screen.getByLabelText('The tune in ABC notation').textContent).toBe(TUNE);
});

test("a tune the ABC reader can't read is said in the reader's words, and nothing is added", async () => {
  serverAnswers({ abc: 'X:1\nnot a tune', answer: '' });
  const record = await showTuneMaker();

  await wish('a tune');
  await screen.findByText('Here is your tune.');
  act(() => {
    screen.getByRole('button', { name: 'Put it in my project' }).click();
  });

  expect(record.addedSongs).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe('the ABC reader says noTune');
});

test('Play the tune plays it before it is in the project, and becomes Stop while it plays', async () => {
  serverAnswers({ abc: TUNE, answer: 'A happy one.' });
  const record = await showTuneMaker();
  await wish('a happy tune');
  await screen.findByText('A happy one.');

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Play the tune' }));
    await Promise.resolve();
  });

  expect(record.previews).toHaveLength(1);
  expect(record.addedSongs).toEqual([]);
  expect(screen.getByRole('button', { name: 'Stop' }).getAttribute('aria-pressed')).toBe('true');
});

test('Send is off until a wish is typed', async () => {
  await showTuneMaker();

  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});

test('the starters show only on an empty chat: once a wish is sent, they are gone', async () => {
  serverAnswers({ abc: TUNE, answer: 'A happy one.' });
  await showTuneMaker();

  expect(screen.queryByRole('button', { name: 'Make a happy tune' })).not.toBeNull();
  await wish('A happy tune');
  await screen.findByText('A happy one.');

  expect(screen.queryByRole('button', { name: 'Make a happy tune' })).toBeNull();
});
