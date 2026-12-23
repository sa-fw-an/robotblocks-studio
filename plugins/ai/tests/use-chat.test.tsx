// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { ChatReply, SentMessage } from '../chat-history';
import { useChat } from '../tools/use-chat';

const REPLY: ChatReply<SentMessage> = { message: { role: 'ai', text: 'A summary.' } };

test("an ask with no message, like Reflection's summary, keeps what the learner is typing", async () => {
  const { result } = renderHook(() => useChat<SentMessage>());
  act(() => {
    result.current.setDraft('Make a square');
  });

  await act(async () => {
    result.current.send(undefined, () => Promise.resolve(REPLY));
    await Promise.resolve();
  });

  expect(result.current.draft).toBe('Make a square');
});

test('a message sent by a button keeps what the learner is typing', async () => {
  const { result } = renderHook(() => useChat<SentMessage>());
  act(() => {
    result.current.setDraft('Make a sq');
  });

  await act(async () => {
    result.current.send({ role: 'learner', text: 'Yes, do it' }, () => Promise.resolve(REPLY));
    await Promise.resolve();
  });

  expect(result.current.draft).toBe('Make a sq');
});

test("sending the learner's message empties the box", async () => {
  const { result } = renderHook(() => useChat<SentMessage>());
  act(() => {
    result.current.setDraft('Make a square');
  });

  await act(async () => {
    result.current.send({ role: 'learner', text: 'Make a square' }, () => Promise.resolve(REPLY));
    await Promise.resolve();
  });

  expect(result.current.draft).toBe('');
});
