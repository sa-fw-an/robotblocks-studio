import { expect, test } from 'vitest';
import { CHILD_SAFE_RULES } from '../ai/child-safe.ts';
import { debugTool } from '../ai/debug-tool.ts';

test('the debug question holds the program, the error and the question, after the child-safe rules', () => {
  const request = debugTool.toRequest({
    outline: 'logic.start',
    error: 'music.note failed with emptySlot',
    question: 'Why?',
  });

  expect(request?.system.startsWith(CHILD_SAFE_RULES)).toBe(true);
  expect(request?.messages).toEqual([
    {
      role: 'user',
      text: 'My program:\nlogic.start\n\nThe error: music.note failed with emptySlot\n\nMy question: Why?',
    },
  ]);
});

test('a debug body with a field missing, or a question too long, is refused', () => {
  expect(debugTool.toRequest({ outline: '', error: '' })).toBeUndefined();
  const longQuestion = { outline: '', error: '', question: 'x'.repeat(501) };
  expect(debugTool.toRequest(longQuestion)).toBeUndefined();
});

test('the hint is replied as it is', () => {
  expect(debugTool.toReply('Look at repeat.')).toEqual({
    status: 200,
    body: { answer: 'Look at repeat.' },
  });
});

test('spaces around a question do not count toward its length', () => {
  const question = `  ${'x'.repeat(500)}  `;
  const request = debugTool.toRequest({ outline: '', error: '', question });

  expect(request?.messages[0]?.text.endsWith(`My question: ${'x'.repeat(500)}`)).toBe(true);
});
