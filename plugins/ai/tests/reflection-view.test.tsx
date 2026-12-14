// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ReflectionView } from '../tools/reflection-view';
import { sentBody, serverAnswers } from './fake-server';
import { showTool } from './show-tool';
import { MELODY } from './test-project';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function press(name: string) {
  await act(async () => {
    screen.getByRole('button', { name }).click();
    await Promise.resolve();
  });
}

async function sendAnswer(text: string) {
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: text } });
  await press('Send');
}

function talkLines(): string[] {
  const log = screen.getByRole('log', { name: 'Your talk with the mentor' });
  return within(log)
    .queryAllByRole('listitem')
    .map((line) => line.textContent);
}

test('the mentor asks first, and each answer goes back with the whole talk', async () => {
  const fetchFake = serverAnswers({ answer: 'What did you make?' });
  await showTool(ReflectionView, MELODY);

  await press('Start talking');
  await screen.findByText('What did you make?');
  await sendAnswer('A tune');
  await screen.findByText('A tune');

  expect(sentBody(fetchFake, 0)).toMatchObject({ messages: [], isEnding: false });
  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'mentor', text: 'What did you make?' },
      { role: 'learner', text: 'A tune' },
    ],
    isEnding: false,
  });
  expect(talkLines()).toEqual([
    'MentorWhat did you make?',
    'YouA tune',
    'MentorWhat did you make?',
  ]);
});

test('Sum up asks for the summary and shows it, with nothing more to answer', async () => {
  const fetchFake = serverAnswers({ answer: 'What did you make?' });
  await showTool(ReflectionView, MELODY);
  await press('Start talking');
  await screen.findByText('What did you make?');
  await sendAnswer('A tune');
  await screen.findByText('A tune');

  const summing = serverAnswers({ answer: '- You made a tune.' });
  await press('Sum up now');

  await screen.findByRole('heading', { name: 'Summary' });
  expect(sentBody(fetchFake, 1)).toMatchObject({ isEnding: false });
  // The mentor's second question is not answered, so it is left out: the talk ends with an answer.
  expect(sentBody(summing)).toEqual({
    outline: expect.any(String) as unknown,
    messages: [
      { role: 'mentor', text: 'What did you make?' },
      { role: 'learner', text: 'A tune' },
    ],
    isEnding: true,
  });
  expect(talkLines()).toEqual([
    'MentorWhat did you make?',
    'YouA tune',
    'MentorWhat did you make?',
  ]);
  expect(screen.getByRole('status').textContent).toBe('Here is what you made and learned.');
  expect(screen.queryByLabelText('Your answer')).toBeNull();
});

test('after the third answer the mentor sums up by itself', async () => {
  const fetchFake = serverAnswers({ answer: 'Tell me more.' });
  await showTool(ReflectionView, MELODY);
  await press('Start talking');
  for (const answer of ['One', 'Two', 'Three']) {
    await screen.findAllByText('Tell me more.');
    await sendAnswer(answer);
  }

  await screen.findByRole('heading', { name: 'Summary' });
  expect(sentBody(fetchFake, 3)).toMatchObject({ isEnding: true });
});

test('a failed ask keeps the talk as it was, and says why', async () => {
  serverAnswers({ answer: 'What did you make?' });
  await showTool(ReflectionView, MELODY);
  await press('Start talking');
  await screen.findByText('What did you make?');

  serverAnswers({ error: 'provider-down' }, 502);
  await sendAnswer('A tune');

  await screen.findByText('The AI does not answer right now. Try again later.');
  expect(talkLines()).toEqual(['MentorWhat did you make?']);
  expect(screen.getByLabelText<HTMLInputElement>('Your answer').value).toBe('A tune');
});

test('Send is off while the answer box is empty or only spaces', async () => {
  serverAnswers({ answer: 'What did you make?' });
  await showTool(ReflectionView, MELODY);
  await press('Start talking');
  await screen.findByText('What did you make?');

  const send = screen.getByRole('button', { name: 'Send' });
  expect(send).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '   ' } });
  expect(send).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'A tune' } });
  expect(send).toHaveProperty('disabled', false);
});
