import { useEffect, useRef, useState } from 'react';
import type { AskFailure, ChatReply } from '../chat-history';

/** Where the chat is: ready for a message, waiting for the AI, or left with no answer, because the
 * learner stopped it or because it failed. */
export type ChatState =
  | { kind: 'ready' }
  | { kind: 'thinking' }
  | { kind: 'stopped' }
  | ({ kind: 'failed' } & AskFailure);

/** How a mode asks the AI: with the chat to send, and a signal that aborts when the learner stops it. */
export type AskChat<Message> = (sent: Message[], stop: AbortSignal) => Promise<ChatReply<Message>>;

/** An ask with no answer yet: the learner's new message, if any, and how to ask. */
export type OpenAsk<Message> = { message: Message | undefined; ask: AskChat<Message> };

/** The one ask a chat has open, from the moment it is sent until it is answered or dropped. */
export function useAsk<Message>() {
  const [open, setOpen] = useState<OpenAsk<Message>>();
  const [state, setState] = useState<ChatState>({ kind: 'ready' });
  const stopper = useRef<AbortController>(undefined);
  // Closing Ask stops the AI too: nobody is left to read the answer.
  useEffect(() => () => stopper.current?.abort(), []);

  /** Asks the AI with these messages. `onAnswer` gets its reply, unless the ask is stopped or fails. */
  const start = (next: OpenAsk<Message>, sent: Message[], onAnswer: (reply: Message) => void) => {
    // A chat has one ask at a time, so Stop always reaches the one at work.
    stopper.current?.abort();
    const stopping = new AbortController();
    stopper.current = stopping;
    setOpen(next);
    setState({ kind: 'thinking' });
    void next.ask(sent, stopping.signal).then((reply) => {
      // Stopped or dropped: nobody waits for this reply.
      if (stopping.signal.aborted) return;
      if ('words' in reply) {
        setState({ kind: 'failed', ...reply });
        return;
      }
      setOpen(undefined);
      setState({ kind: 'ready' });
      onAnswer(reply.message);
    });
  };

  /** Stops the answer the AI is working on, and keeps the ask, to try again. */
  const stop = () => {
    stopper.current?.abort();
    setState({ kind: 'stopped' });
  };

  /** Stops and forgets the ask. */
  const drop = () => {
    stopper.current?.abort();
    setOpen(undefined);
    setState({ kind: 'ready' });
  };

  return { open, state, start, stop, drop };
}
