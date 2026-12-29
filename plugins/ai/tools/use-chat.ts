import { useState } from 'react';
import { cutText } from '../chat-history';
import type { SentMessage } from '../chat-history';
import { useAsk } from './use-ask';
import type { AskChat, OpenAsk } from './use-ask';

/** The most the box holds: the server takes a learner's message of up to 2000 characters. */
export const MOST_DRAFT_CHARACTERS = 2_000;

// The box itself stops only what is typed, not words a button puts in it, so those are cut here.
function useDraft() {
  const [draft, setDraft] = useState('');
  const setCutDraft = (text: string) => {
    setDraft(cutText(text, MOST_DRAFT_CHARACTERS));
  };
  return [draft, setCutDraft] as const;
}

/** A chat with the AI, kept only in the open window. A message with no answer, stopped or failed, stays
 * under the chat to try again or edit; the next message sent takes its place. */
export function useChat<Message extends SentMessage>() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useDraft();
  const { open, state, start, stop, drop } = useAsk<Message>();
  const unanswered = open?.message;

  const startAsk = (next: OpenAsk<Message>) => {
    const asked = next.message === undefined ? [] : [next.message];
    start(next, [...messages, ...asked], (reply) => {
      setMessages((current) => [...current, ...asked, reply]);
    });
  };

  /** Asks the AI with the chat and the learner's new message, if any, then adds the AI's reply. */
  const send = (message: Message | undefined, ask: AskChat<Message>) => {
    // A starter or button sends its own words, and keeps what the learner is typing.
    if (message?.text === draft.trim()) setDraft('');
    startAsk({ message, ask });
  };

  /** Asks again, the same way, what got no answer. */
  const tryAgain = () => {
    if (open !== undefined) startAsk(open);
  };

  /** Takes the message with no answer out of the chat and puts its words back in the box. */
  const edit = () => {
    const words = unanswered?.text ?? '';
    setDraft(draft === '' ? words : `${words}\n${draft}`);
    drop();
  };

  const newChat = () => {
    drop();
    setMessages([]);
    setDraft('');
  };

  /** Changes one message the chat already has, like marking a program as put in the project. */
  const changeMessage = (old: Message, changed: Message) => {
    setMessages((current) => current.map((message) => (message === old ? changed : message)));
  };

  /** The learner's words this AI message answers. */
  const wordsBefore = (message: Message) => messages[messages.indexOf(message) - 1]?.text ?? '';

  const shown = unanswered === undefined ? messages : [...messages, unanswered];
  // Nothing said and nothing asked yet: the place for starters.
  const isBlank = shown.length === 0 && state.kind === 'ready';
  const canEdit = unanswered !== undefined;
  const actions = { setDraft, send, stop, tryAgain, edit, newChat, changeMessage, wordsBefore };
  return { messages, shown, isBlank, canEdit, state, draft, ...actions };
}
