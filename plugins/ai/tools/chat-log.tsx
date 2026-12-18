import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { SentMessage } from '../chat-history';
import { AnswerText } from './answer-text';
import type { LinkBlocks } from './answer-text';
import './chat-log.css';
import { ThinkingCard } from './thinking-card';
import type { ThinkingWords } from './thinking-card';

/** A message as the log shows it: a summary, say, has a title over its words. */
export type ShownMessage = SentMessage & { title?: string };

type ChatLogProps<Message extends ShownMessage> = {
  label: string;
  // Who said each message, by its role, like "You" and "AI".
  speakers: Readonly<Record<string, string>>;
  messages: readonly Message[];
  // What the AI's card says while it works, or undefined when it is not working.
  thinking: ThinkingWords | undefined;
  // What shows under an AI message, like the program it made, or nothing.
  renderMade: (message: Message) => ReactNode;
  // Bold words that name blocks become buttons that show those blocks.
  linkBlocks: LinkBlocks;
  linkTip: string;
};

/** The chat so far, as soft cards: the learner's at the end of the line, the AI's at the start. The
 * chat scrolls to the newest message, and a screen reader hears each new one. */
export function ChatLog<Message extends ShownMessage>(props: ChatLogProps<Message>): ReactNode {
  const log = useRef<HTMLOListElement>(null);
  const count = props.messages.length;
  const isThinking = props.thinking !== undefined;
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [count, isThinking]);
  return (
    <ol ref={log} className="ai-chat-log" role="log" aria-live="polite" aria-label={props.label}>
      {props.messages.map((message, index) => (
        <li key={index} className="ai-message" data-role={message.role}>
          <span className="ai-speaker">{props.speakers[message.role]}</span>
          {message.title !== undefined && <h3>{message.title}</h3>}
          <AnswerText text={message.text} linkBlocks={props.linkBlocks} linkTip={props.linkTip} />
          {props.renderMade(message)}
        </li>
      ))}
      {props.thinking !== undefined && <ThinkingCard words={props.thinking} />}
    </ol>
  );
}
