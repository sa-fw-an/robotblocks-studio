import { expect, test } from 'vitest';
import { reflectTool } from '../ai/reflect-tool.ts';

const QUESTION = { role: 'mentor', text: 'Your project plays a tune. Is that right?' };
const ANSWER = { role: 'learner', text: 'Yes, a happy one.' };
const TALK = [QUESTION, ANSWER];

test('the talk goes to the model after the project, the mentor as the model', () => {
  const request = reflectTool.toRequest({
    outline: 'logic.start',
    mentor: 'guide',
    messages: TALK,
    isEnding: false,
  });

  expect(request?.messages).toEqual([
    { role: 'user', text: 'Here is the project I made:\nlogic.start' },
    { role: 'assistant', text: 'Your project plays a tune. Is that right?' },
    { role: 'user', text: 'Yes, a happy one.' },
  ]);
  expect(request?.system).not.toContain('sum up');
});

test('at the end the model is asked to sum up', () => {
  const request = reflectTool.toRequest({
    outline: '',
    mentor: 'guide',
    messages: TALK,
    isEnding: true,
  });

  expect(request?.system).toContain('sum up');
});

test('a talk out of turn, too long, or summed up with no answer is refused', () => {
  const learnerFirst = [ANSWER, QUESTION];
  const tooLong = Array.from({ length: 11 }, () => TALK).flat();

  expect(
    reflectTool.toRequest({
      outline: '',
      mentor: 'guide',
      messages: learnerFirst,
      isEnding: false,
    }),
  ).toBeUndefined();
  expect(
    reflectTool.toRequest({ outline: '', mentor: 'guide', messages: tooLong, isEnding: false }),
  ).toBeUndefined();
  expect(
    reflectTool.toRequest({ outline: '', mentor: 'guide', messages: [], isEnding: true }),
  ).toBeUndefined();
  expect(
    reflectTool.toRequest({ outline: '', mentor: 'guide', messages: [QUESTION], isEnding: false }),
  ).toBeUndefined();
});

test('a blank answer is refused', () => {
  const blank = [QUESTION, { role: 'learner', text: '  ' }];

  expect(
    reflectTool.toRequest({ outline: '', mentor: 'guide', messages: blank, isEnding: false }),
  ).toBeUndefined();
});

test('the chosen mentor talks about its own part, and a mentor the server does not know is refused', () => {
  const music = reflectTool.toRequest({
    outline: '',
    mentor: 'music',
    messages: TALK,
    isEnding: false,
  });
  const unknown = { outline: '', mentor: 'pirate', messages: TALK, isEnding: false };

  expect(music?.system).toContain('music mentor');
  expect(reflectTool.toRequest(unknown)).toBeUndefined();
});

test('at the end the last answer asks for the summary too', () => {
  const request = reflectTool.toRequest({
    outline: '',
    mentor: 'guide',
    messages: TALK,
    isEnding: true,
  });

  expect(request?.messages.at(-1)?.text).toContain('sum up our talk');
});
