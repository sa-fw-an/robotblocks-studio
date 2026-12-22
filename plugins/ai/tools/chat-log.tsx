import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { SentMessage } from '../chat-history';
import { AnswerText } from './answer-text';
import type { LinkBlocks } from './answer-text';
import './chat-log.css';
import type { ChatState } from './use-ask';

/** A message as the log shows it: a summary, say, has a title over its words. */
export type ShownMessage = SentMessage & { title?: string };

type ChatLogProps<Message extends ShownMessage> = {
  label: string;
  // Who said each message, by its role, like "You" and "AI".
  speakers: Readonly<Record<string, string>>;
  messages: readonly Message[];
  state: ChatState;
  // What shows under an AI message, like the program it made, or nothing.
  renderMade: (message: Message) => ReactNode;
  // Bold words that name blocks become buttons that show those blocks.
  linkBlocks: LinkBlocks;
  linkTip: string;
  // The last card, under the messages: the AI at work, or why there is no answer.
  children: ReactNode;
};

/** The chat so far, as soft cards: the learner's at the end of the line, the AI's at the start. The
 * chat scrolls to the newest message, and a screen reader hears each new one. */
export function ChatLog<Message extends ShownMessage>(props: ChatLogProps<Message>): ReactNode {
  const log = useRef<HTMLOListElement>(null);
  const count = props.messages.length;
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [count, props.state.kind]);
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
      {props.children}
    </ol>
  );
}
