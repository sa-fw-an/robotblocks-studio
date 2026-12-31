// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { ChatReply, SentMessage } from '../chat-history';
import { useChat } from '../tools/use-chat';

const REPLY: ChatReply<SentMessage> = { message: { role: 'ai', text: 'A summary.' } };

test('sending what is in the box empties it, and any other ask keeps what the learner is typing', async () => {
  const { result } = renderHook(() => useChat<SentMessage>());
  const sendWhileTyping = async (message: SentMessage | undefined) => {
    act(() => {
      result.current.setDraft('Make a square');
    });
    await act(async () => {
      result.current.send(message, () => Promise.resolve(REPLY));
      await Promise.resolve();
    });
    return result.current.draft;
  };

  // Reflection's summary is asked for with no message, and some buttons send their own.
  expect(await sendWhileTyping(undefined)).toBe('Make a square');
  expect(await sendWhileTyping({ role: 'learner', text: 'Yes, do it' })).toBe('Make a square');
  expect(await sendWhileTyping({ role: 'learner', text: 'Make a square' })).toBe('');
});
