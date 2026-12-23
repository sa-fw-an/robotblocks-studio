import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import { blocksNamed } from '../block-links';
import { ChatInput } from './chat-input';
import { ChatLog } from './chat-log';
import type { ShownMessage } from './chat-log';
import { ChatStarters } from './chat-starters';
import { ThinkingCard } from './thinking-card';
import { UnansweredCard } from './unanswered-card';
import type { AiCheck } from './use-ai-check';
import type { useChat } from './use-chat';

/** The words one mode's chat shows: the log's name, the box's label and example, and the mode's own line about undo, if any. */
export type ChatWords = { log: string; input: string; example: string; note?: string };

type ChatWindowProps<Message extends ShownMessage> = {
  api: PluginApi;
  check: AiCheck;
  chat: ReturnType<typeof useChat<Message>>;
  words: ChatWords;
  speakers: Readonly<Record<string, string>>;
  renderMade: (message: Message) => ReactNode;
  onSend: (text: string) => void;
  // Quick ways to start, like Give me a hint: they fill an empty chat and go once it has begun.
  starters: ToolAction[];
  // Buttons over the box once the chat has begun, like Reflection's Sum up now.
  actions?: ToolAction[];
  // A row of the mode's own controls over the chat, like the mentor to talk with.
  tools?: ReactNode;
  // What shows in the chat before its first message, like the summary of the last talk.
  beforeChat?: ReactNode;
  // Words to say in the status line, like what putting a program in the project did.
  said?: string;
  isInputOff?: boolean;
  // What the AI is doing now, like fixing a problem, when the mode knows.
  workingWords?: string;
  // Moves the focus to the chat when it opens, as the button that opened it is gone.
  needsFocus?: boolean;
};

// The one line a screen reader hears change: the server check, or what Ask just did.
function statusWords(api: PluginApi, check: AiCheck, said?: string) {
  if (check.kind === 'checking') return api.text.find('status.checking');
  if (check.kind === 'off') return check.words;
  return said ?? '';
}

// Each block a word names glows in the workspace, the editor gliding to it.
function blockLink(api: PluginApi, words: string): (() => void) | undefined {
  const blocks = blocksNamed(api.program.read(), words);
  if (blocks.length === 0) return undefined;
  return () => {
    for (const block of blocks) api.tools.showBlock(block);
  };
}

/** Starters that send their own words as a message, like Give me a hint. Their words are under `starters.<mode>`. */
export function sendingStarters(
  api: PluginApi,
  mode: string,
  names: readonly string[],
  send: (text: string) => void,
): ToolAction[] {
  return names.map((name) => {
    const label = api.text.find(`starters.${mode}.${name}`);
    return {
      name,
      label,
      act: () => {
        send(label);
      },
    };
  });
}

type ChatFootProps<Message extends ShownMessage> = ChatWindowProps<Message> & {
  isOff: boolean;
  box: RefObject<HTMLTextAreaElement | null>;
};

// The foot: how things went, the mode's buttons, the box to write in, and a reminder that undo works.
function ChatFoot<Message extends ShownMessage>(props: ChatFootProps<Message>): ReactNode {
  const { api, chat, isOff, actions = [] } = props;
  const find = (key: string) => api.text.find(key);
  return (
    <div className="ai-chat-foot">
      <p role="status" className="ai-status">
        {statusWords(api, props.check, props.said)}
      </p>
      {actions.length > 0 && (
        <div className="ai-actions">
          {actions.map((action) => (
            <button key={action.name} type="button" disabled={isOff} onClick={action.act}>
              {action.label}
            </button>
          ))}
        </div>
      )}
      <ChatInput
        box={props.box}
        label={props.words.input}
        example={props.words.example}
        sendWords={find('chat.send')}
        stopWords={find('chat.stop')}
        draft={chat.draft}
        isOff={isOff || props.isInputOff === true}
        isThinking={chat.state.kind === 'thinking'}
        onDraft={chat.setDraft}
        onSend={props.onSend}
        onStop={chat.stop}
      />
      <p className="ai-note">{props.words.note ?? find('chat.note')}</p>
    </div>
  );
}

// New work, like fixing a problem, starts the card and its later words from the beginning.
function WorkingCard({ api, words }: { api: PluginApi; words: string | undefined }): ReactNode {
  return <ThinkingCard key={words} find={(key) => api.text.find(key)} words={words} />;
}

type ChatMessagesProps<Message extends ShownMessage> = ChatWindowProps<Message> & {
  focusChat: () => void;
  onEdit: () => void;
};

// The messages, with the last card under them, or the starters while the chat is blank.
function ChatMessages<Message extends ShownMessage>(props: ChatMessagesProps<Message>): ReactNode {
  const { api, chat, check, focusChat } = props;
  const isOff = check.kind !== 'on';
  return (
    <>
      <ChatLog
        label={props.words.log}
        speakers={props.speakers}
        messages={chat.shown}
        state={chat.state}
        renderMade={props.renderMade}
        linkBlocks={(words) => blockLink(api, words)}
        linkTip={api.text.find('chat.showBlocks')}
      >
        {chat.state.kind === 'thinking' && <WorkingCard api={api} words={props.workingWords} />}
        <UnansweredCard
          api={api}
          state={chat.state}
          isOff={isOff}
          canEdit={chat.canEdit}
          onTryAgain={() => {
            focusChat();
            chat.tryAgain();
          }}
          onEdit={props.onEdit}
        />
      </ChatLog>
      {chat.isBlank && (
        <ChatStarters
          title={api.text.find('chat.starters')}
          starters={props.starters}
          isOff={isOff}
          onStart={focusChat}
        />
      )}
    </>
  );
}

/** One chat look for every mode of Ask: the messages, or starters in a blank chat, a status line, and the box to write in. */
export function ChatWindow<Message extends ShownMessage>(
  props: ChatWindowProps<Message>,
): ReactNode {
  const { chat, needsFocus = false } = props;
  const scroll = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const isOff = props.check.kind !== 'on' || chat.state.kind === 'thinking';
  useEffect(() => {
    if (needsFocus) scroll.current?.focus();
  }, [needsFocus]);
  return (
    <div className="ai-chat">
      {props.tools}
      <div ref={scroll} className="ai-chat-scroll" tabIndex={-1}>
        {chat.isBlank && props.beforeChat}
        <ChatMessages
          {...props}
          // A pressed starter or Try again goes away, so the focus moves to the chat, not off the page.
          focusChat={() => scroll.current?.focus()}
          onEdit={() => {
            chat.edit();
            box.current?.focus();
          }}
        />
      </div>
      <ChatFoot {...props} box={box} isOff={isOff} />
    </div>
  );
}
