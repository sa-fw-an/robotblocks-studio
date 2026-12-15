import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { Icon } from '@rbs/plugin-api';
import { ChatInput } from './chat-input';
import { ChatLog } from './chat-log';
import type { ShownMessage } from './chat-log';
import type { AiCheck } from './use-ai-check';
import type { useChat } from './use-chat';

/** The words one tool's chat shows: the log's name, what shows before the first message, and the box's label and example. */
export type ChatWords = { log: string; intro: string; input: string; example: string };

type ChatWindowProps<Message extends ShownMessage> = {
  api: PluginApi;
  check: AiCheck;
  chat: ReturnType<typeof useChat<Message>>;
  words: ChatWords;
  speakers: Readonly<Record<string, string>>;
  renderMade: (message: Message) => ReactNode;
  onSend: (text: string) => void;
  // More buttons for the toolbar, before New chat, like Sum up now.
  tools?: ReactNode;
  // What the empty chat offers under its intro, like Start talking.
  emptyAction?: ReactNode;
  // Words to say in the status line, like what putting a program in the project did.
  said?: string;
  isInputOff?: boolean;
};

// The one line a screen reader hears change: the server check, a problem, or what the tool just did.
function statusWords(api: PluginApi, check: AiCheck, problem: string | undefined, said?: string) {
  if (check.kind === 'checking') return api.text.find('status.checking');
  if (check.kind === 'off') return check.words;
  return problem ?? said ?? '';
}

type ChatToolbarProps = { api: PluginApi; tools: ReactNode; onNewChat: () => void };

function ChatToolbar({ api, tools, onNewChat }: ChatToolbarProps): ReactNode {
  return (
    <div className="ai-chat-toolbar" role="toolbar" aria-label={api.text.find('chat.toolbar')}>
      {tools}
      <button type="button" className="ai-quiet" onClick={onNewChat}>
        <Icon name="newFile" />
        {api.text.find('chat.newChat')}
      </button>
    </div>
  );
}

function ChatEmpty({ intro, action }: { intro: string; action: ReactNode }): ReactNode {
  return (
    <div className="ai-chat-empty">
      <Icon name="sparkle" />
      <p>{intro}</p>
      {action}
    </div>
  );
}

/** One chat look for every AI tool: a toolbar with New chat, the messages, a status line, and the box to write in. */
export function ChatWindow<Message extends ShownMessage>(
  props: ChatWindowProps<Message>,
): ReactNode {
  const { api, chat } = props;
  const find = (key: string) => api.text.find(key);
  const isOff = props.check.kind !== 'on' || chat.state.isThinking;
  const isEmpty = chat.shown.length === 0 && !chat.state.isThinking;
  return (
    <div className="ai-chat">
      <ChatToolbar api={api} tools={props.tools} onNewChat={chat.newChat} />
      {isEmpty && <ChatEmpty intro={props.words.intro} action={props.emptyAction} />}
      <ChatLog
        label={props.words.log}
        speakers={props.speakers}
        messages={chat.shown}
        thinking={chat.state.isThinking ? find('status.asking') : undefined}
        renderMade={props.renderMade}
      />
      <p
        role="status"
        className={chat.state.problem === undefined ? 'ai-status' : 'ai-status ai-problem'}
      >
        {statusWords(api, props.check, chat.state.problem, props.said)}
      </p>
      <ChatInput
        label={props.words.input}
        example={props.words.example}
        sendWords={find('chat.send')}
        draft={chat.draft}
        isOff={isOff || props.isInputOff === true}
        onDraft={chat.setDraft}
        onSend={props.onSend}
      />
    </div>
  );
}
