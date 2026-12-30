// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswers } from './fake-server';
import { showAsk } from './show-tool';
import { PLUGINS } from './stand-ins';
import { MELODY } from './test-project';

const PROJECT = { ...MELODY, blocks: { ...MELODY.blocks, r9: { name: 'ai.reflection' } } };

// Ask as the reflection block opens it.
const showReflection = () => showAsk(PROJECT, { openedFrom: 'r9' });

// A mentor turn as the server gives it: the question and its stamps.
const QUESTION = {
  answer: 'What did you make?',
  kind: 'question',
  engagement: 'engaged',
  simplified: false,
  isOpen: true,
  peopleAdjacent: false,
};
const STAMPED = { kind: 'question', engagement: 'engaged', simplified: false };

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
  // Only the messages themselves, not the items of a list inside one.
  return Array.from(log.children, (line) => line.textContent);
}

test('the mentor asks first, and each answer goes back with the whole talk', async () => {
  const fetchFake = serverAnswers(QUESTION);
  await showReflection();

  await press('Start talking');
  await screen.findByText('What did you make?');
  await sendAnswer('A tune');
  await screen.findByText('A tune');

  expect(sentBody(fetchFake, 0)).toMatchObject({ mentor: 'guide', messages: [], isEnding: false });
  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'mentor', text: 'What did you make?', ...STAMPED },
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

test('Sum up asks for the summary and shows it under its title, with nothing more to answer', async () => {
  const fetchFake = serverAnswers(QUESTION);
  await showReflection();
  await press('Start talking');
  await screen.findByText('What did you make?');
  await sendAnswer('A tune');
  await screen.findByText('A tune');

  const summing = serverAnswers({ answer: '- You made a tune.' });
  await press('Sum up now');

  await screen.findByRole('heading', { name: 'Summary' });
  expect(sentBody(fetchFake, 1)).toMatchObject({ isEnding: false });
  // The mentor's second question is not answered, so it is left out: the talk ends with an answer.
  expect(sentBody(summing)).toMatchObject({
    outline: expect.any(String) as unknown,
    plugins: PLUGINS,
    mentor: 'guide',
    messages: [
      { role: 'mentor', text: 'What did you make?', ...STAMPED },
      { role: 'learner', text: 'A tune' },
    ],
    isEnding: true,
  });
  expect(talkLines()).toEqual([
    'MentorWhat did you make?',
    'YouA tune',
    'MentorWhat did you make?',
    'MentorSummaryYou made a tune.',
  ]);
  // The talk is over: New chat starts another.
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'More' } });
  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});

test('a failed ask keeps the answer in the talk and says why, with Sum up now gone until it is sent', async () => {
  serverAnswers(QUESTION);
  await showReflection();
  await press('Start talking');
  await screen.findByText('What did you make?');

  serverAnswers({ error: 'provider-down' }, 502);
  await sendAnswer('A tune');

  await screen.findByText("The AI isn't answering right now. Try again later.");
  expect(talkLines().slice(0, 2)).toEqual(['MentorWhat did you make?', 'YouA tune']);
  expect(screen.queryByRole('button', { name: 'Sum up now' })).toBeNull();
});

test('Send is off while the answer box is empty or only spaces', async () => {
  serverAnswers(QUESTION);
  await showReflection();
  await press('Start talking');
  await screen.findByText('What did you make?');

  const send = screen.getByRole('button', { name: 'Send' });
  expect(send).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '   ' } });
  expect(send).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'A tune' } });
  expect(send).toHaveProperty('disabled', false);
});

test('the chosen mentor goes with each message', async () => {
  const fetchFake = serverAnswers(QUESTION);
  await showReflection();

  fireEvent.click(screen.getByRole('button', { name: /^Mentor/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Music' }));
  await press('Start talking');
  await screen.findByText('What did you make?');

  expect(sentBody(fetchFake)).toMatchObject({ mentor: 'music' });
});

test('a floor request has no words, so Ask asks its own simple question with the stamps it got', async () => {
  const fetchFake = serverAnswers({
    kind: 'floor-request',
    engagement: 'unsure',
    simplified: true,
  });
  await showReflection();

  await press('Start talking');
  await screen.findByText('What part of your project do you like best?');
  await sendAnswer('The drums');
  await screen.findByText('The drums');

  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      {
        role: 'mentor',
        text: 'What part of your project do you like best?',
        kind: 'floor-request',
        engagement: 'unsure',
        simplified: true,
      },
      { role: 'learner', text: 'The drums' },
    ],
  });
});

test('the end of the talk closes it with the next step, which the next talk sends back', async () => {
  serverAnswers(QUESTION);
  await showReflection();
  await press('Start talking');
  await screen.findByText('What did you make?');

  serverAnswers({ end: { reason: 'learner-done', nextStep: 'add drums', asked: true } });
  await sendAnswer('Add drums');
  await screen.findByText('Thanks for talking about your work. Next time you want to: add drums');

  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
  const later = serverAnswers(QUESTION);
  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
  await press('Start talking');
  expect(sentBody(later)).toMatchObject({ previousNextStep: 'add drums', title: '' });
});

async function sumUpATalk() {
  serverAnswers(QUESTION);
  const record = await showReflection();
  await press('Start talking');
  await screen.findByText('What did you make?');
  await sendAnswer('A tune');
  await screen.findByText('A tune');
  serverAnswers({ answer: '- You made a tune.' });
  await press('Sum up now');
  await screen.findByRole('heading', { name: 'Summary' });
  return record;
}

test('the summary is kept with the project, in one step, and shows before the next talk', async () => {
  const record = await sumUpATalk();

  await press('New chat');

  expect(record.edits).toEqual(['ai.edits.keepSummary']);
  const kept = screen.getByRole('region', { name: 'Summary of your last talk' });
  expect(kept.textContent).toContain('You made a tune.');
  expect(kept.textContent).toContain('anyone you give the project to can read it');
});

test('the kept summary can be removed from the project', async () => {
  const record = await sumUpATalk();
  await press('New chat');

  await press('Remove the summary');

  expect(record.edits.at(-1)).toBe('ai.edits.removeSummary');
  expect(screen.queryByRole('region', { name: 'Summary of your last talk' })).toBeNull();
});

test('a project that keeps a summary shows it as soon as Reflection opens', async () => {
  serverAnswers(QUESTION);

  await showAsk(
    { ...PROJECT, pluginData: { ai: { summary: 'You drew a star.' } } },
    { openedFrom: 'r9' },
  );

  expect(screen.getByText('You drew a star.')).toBeTruthy();
});
