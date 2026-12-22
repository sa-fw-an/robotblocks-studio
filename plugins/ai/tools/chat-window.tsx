import type { ReactNode } from 'react';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import { blocksNamed } from '../block-links';
import { ChatInput } from './chat-input';
import { ChatLog } from './chat-log';
import type { ShownMessage } from './chat-log';
import type { AiCheck } from './use-ai-check';
import type { useChat } from './use-chat';

/** The words one mode's chat shows: the log's name, and the box's label and example. */
export type ChatWords = { log: string; input: string; example: string };

type ChatWindowProps<Message extends ShownMessage> = {
  api: PluginApi;
  check: AiCheck;
  chat: ReturnType<typeof useChat<Message>>;
  words: ChatWords;
  speakers: Readonly<Record<string, string>>;
  renderMade: (message: Message) => ReactNode;
  onSend: (text: string) => void;
  // Quick ways to start, as chips over the box, like Give me a hint.
  starters: ToolAction[];
  // A row of the mode's own controls over the chat, like the mentor to talk with.
  tools?: ReactNode;
  // What shows in the chat before its first message, like the summary of the last talk.
  beforeChat?: ReactNode;
  // Words to say in the status line, like what putting a program in the project did.
  said?: string;
  isInputOff?: boolean;
};

// The one line a screen reader hears change: the server check, a problem, or what Ask just did.
function statusWords(api: PluginApi, check: AiCheck, problem: string | undefined, said?: string) {
  if (check.kind === 'checking') return api.text.find('status.checking');
  if (check.kind === 'off') return check.words;
  return problem ?? said ?? '';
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

// Starters only help a chat get going: once it has a message, they are gone.
function Starters({ label, starters }: { label: string; starters: ToolAction[] }): ReactNode {
  if (starters.length === 0) return null;
  return (
    <div className="ai-starters" role="group" aria-label={label}>
      {starters.map((starter) => (
        <button
          key={starter.name}
          type="button"
          disabled={starter.isDisabled ?? false}
          onClick={starter.act}
        >
          {starter.label}
        </button>
      ))}
    </div>
  );
}

type ChatFootProps<Message extends ShownMessage> = ChatWindowProps<Message> & { isOff: boolean };

// The foot: how things went, the starters, the box to write in, and a reminder that undo works.
function ChatFoot<Message extends ShownMessage>(props: ChatFootProps<Message>): ReactNode {
  const { api, chat, isOff } = props;
  const find = (key: string) => api.text.find(key);
  const starters = props.starters.map((starter) => ({
    ...starter,
    isDisabled: isOff || starter.isDisabled === true,
  }));
  return (
    <div className="ai-chat-foot">
      <p
        role="status"
        className={chat.state.problem === undefined ? 'ai-status' : 'ai-status ai-problem'}
      >
        {statusWords(api, props.check, chat.state.problem, props.said)}
      </p>
      <Starters label={find('chat.starters')} starters={starters} />
      <ChatInput
        label={props.words.input}
        example={props.words.example}
        sendWords={find('chat.send')}
        draft={chat.draft}
        isOff={isOff || props.isInputOff === true}
        onDraft={chat.setDraft}
        onSend={props.onSend}
      />
      <p className="ai-note">{find('chat.note')}</p>
    </div>
  );
}

/** One chat look for every mode of Ask: the messages, a status line, starters, and the box to write in. */
export function ChatWindow<Message extends ShownMessage>(
  props: ChatWindowProps<Message>,
): ReactNode {
  const { api, chat } = props;
  const isOff = props.check.kind !== 'on' || chat.state.isThinking;
  return (
    <div className="ai-chat">
      {props.tools}
      <div className="ai-chat-scroll">
        {chat.shown.length === 0 && props.beforeChat}
        <ChatLog
          label={props.words.log}
          speakers={props.speakers}
          messages={chat.shown}
          thinking={
            chat.state.isThinking
              ? {
                  now: api.text.find('status.asking'),
                  stillWorking: api.text.find('status.stillWorking'),
                }
              : undefined
          }
          renderMade={props.renderMade}
          linkBlocks={(words) => blockLink(api, words)}
          linkTip={api.text.find('chat.showBlocks')}
        />
      </div>
      <ChatFoot {...props} isOff={isOff} />
    </div>
  );
}
