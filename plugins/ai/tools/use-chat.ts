import { useRef, useState } from 'react';
import type { ChatReply, SentMessage } from '../chat-history';

/** Where the chat is: waiting for the AI or not, and the words of the last problem, if any. */
export type ChatState = { isThinking: boolean; problem: string | undefined };

/** A chat with the AI, kept only in the open window. A failed ask leaves the chat as it was and
 * gives the learner's words back to the box, so they can send them again. */
export function useChat<Message extends SentMessage>() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<Message | undefined>();
  const [state, setState] = useState<ChatState>({ isThinking: false, problem: undefined });
  const [draft, setDraft] = useState('');
  // A reply that comes after New chat belongs to the old chat, so it is dropped.
  const chatNumber = useRef(0);

  /** Asks the AI with the chat and the learner's new message, if any, then adds the AI's reply. */
  const send = (
    newMessage: Message | undefined,
    ask: (sent: Message[]) => Promise<ChatReply<Message>>,
  ) => {
    const sent = newMessage === undefined ? messages : [...messages, newMessage];
    const number = chatNumber.current;
    setPending(newMessage);
    // An ask with no message, like Reflection's summary, keeps what the learner is typing.
    if (newMessage !== undefined) setDraft('');
    setState({ isThinking: true, problem: undefined });
    void ask(sent).then((reply) => {
      if (number !== chatNumber.current) return;
      setPending(undefined);
      if ('words' in reply) {
        setState({ isThinking: false, problem: reply.words });
        if (newMessage !== undefined) setDraft(newMessage.text);
        return;
      }
      setMessages([...sent, reply.message]);
      setState({ isThinking: false, problem: undefined });
    });
  };

  const newChat = () => {
    chatNumber.current += 1;
    setMessages([]);
    setPending(undefined);
    setDraft('');
    setState({ isThinking: false, problem: undefined });
  };

  /** Changes one message the chat already has, like marking a program as put in the project. */
  const changeMessage = (old: Message, changed: Message) => {
    setMessages((current) => current.map((message) => (message === old ? changed : message)));
  };

  const shown = pending === undefined ? messages : [...messages, pending];
  return { messages, shown, state, draft, setDraft, send, newChat, changeMessage };
}
