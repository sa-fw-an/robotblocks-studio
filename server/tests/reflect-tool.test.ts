import { expect, test } from 'vitest';
import { reflectTool } from '../ai/reflect-tool.ts';

const QUESTION = { role: 'mentor', text: 'Your project plays a tune. Is that right?' };
const ANSWER = { role: 'learner', text: 'Yes, a happy one.' };
const TALK = [QUESTION, ANSWER];

test('the talk goes to the model after the project, the mentor as the model', () => {
  const request = reflectTool.toRequest({
    outline: 'logic.start',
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
  const request = reflectTool.toRequest({ outline: '', messages: TALK, isEnding: true });

  expect(request?.system).toContain('sum up');
});

test('a talk out of turn, too long, or summed up with no answer is refused', () => {
  const learnerFirst = [ANSWER, QUESTION];
  const tooLong = Array.from({ length: 5 }, () => TALK).flat();

  expect(
    reflectTool.toRequest({ outline: '', messages: learnerFirst, isEnding: false }),
  ).toBeUndefined();
  expect(
    reflectTool.toRequest({ outline: '', messages: tooLong, isEnding: false }),
  ).toBeUndefined();
  expect(reflectTool.toRequest({ outline: '', messages: [], isEnding: true })).toBeUndefined();
  expect(
    reflectTool.toRequest({ outline: '', messages: [QUESTION], isEnding: false }),
  ).toBeUndefined();
});

test('a blank answer is refused', () => {
  const blank = [QUESTION, { role: 'learner', text: '  ' }];

  expect(reflectTool.toRequest({ outline: '', messages: blank, isEnding: false })).toBeUndefined();
});
