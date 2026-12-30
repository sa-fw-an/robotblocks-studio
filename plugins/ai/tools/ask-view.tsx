import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { downloadFile, Dropdown, Icon } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import type { AssistantMessage } from '../ask-assistant';
import { ASK_MODES, modeOpenedFrom } from '../ask-modes';
import { chatAsText } from '../chat-file';
import type { SavedMessage } from '../chat-file';
import type { AskMode } from '../ask-modes';
import type { TuneMessage } from '../ask-tune';
import { HelperChat } from './assistant-chat';
import { BuilderChat, useBuilderChat } from './builder-chat';
import { FirstNotice } from './first-notice';
import { ReflectionChat, useReflectionChat } from './reflection-chat';
import { TuneChat } from './tune-chat';
import { useAiCheck } from './use-ai-check';
import { useChat } from './use-chat';

/** What the bar does to the chat of the mode shown: empty it, unless it is blank, or save it as a text file. */
type ChatActions = {
  isBlank: boolean;
  newChat: () => void;
  messages: readonly SavedMessage[];
};

type AskBarProps = {
  api: PluginApi;
  mode: AskMode;
  onMode: (mode: AskMode) => void;
  chat: ChatActions;
};

// Who said each message, by its role, in the saved file.
function speakersOf(api: PluginApi): Record<string, string> {
  return {
    learner: api.text.find('chat.you'),
    ai: api.text.find('chat.ai'),
    mentor: api.text.find('reflect.mentor'),
  };
}

function saveChat(api: PluginApi, mode: AskMode, messages: readonly SavedMessage[]): void {
  const name = `${api.text.find('tools.ask')} - ${api.text.find(`modes.${mode}`)}.txt`;
  downloadFile(name, chatAsText(messages, speakersOf(api)), 'text/plain');
}

// Each mode's one line about what it does, shown beside the mode and under it in the list.
const MODE_ABOUT_KEYS: Readonly<Record<AskMode, string>> = {
  helper: 'debug.intro',
  builder: 'builder.intro',
  tune: 'tune.intro',
  reflection: 'reflect.intro',
};

function ChatButton(props: {
  label: string;
  icon: 'download' | 'newFile';
  isOff: boolean;
  act: () => void;
}) {
  return (
    <button
      type="button"
      className="rbs-icon-button"
      aria-label={props.label}
      data-tip={props.label}
      disabled={props.isOff}
      onClick={props.act}
    >
      <Icon name={props.icon} />
    </button>
  );
}

// The mode to pick and what it does, then Save the chat and New chat, which act only on the chat of
// the mode shown. Save is off until there is an answer, New chat until something is asked.
function AskBar({ api, mode, onMode, chat }: AskBarProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <div className="ai-bar">
      <Dropdown
        label={find('modes.label')}
        options={ASK_MODES.map((value) => ({
          value,
          label: find(`modes.${value}`),
          description: find(MODE_ABOUT_KEYS[value]),
        }))}
        value={mode}
        onChange={(value) => {
          const picked = ASK_MODES.find((name) => name === value);
          if (picked !== undefined) onMode(picked);
        }}
      />
      <p className="ai-bar-about">{find(MODE_ABOUT_KEYS[mode])}</p>
      <span className="ai-bar-end">
        <ChatButton
          label={find('chat.save')}
          icon="download"
          isOff={chat.messages.length === 0}
          act={() => {
            saveChat(api, mode, chat.messages);
          }}
        />
        <ChatButton
          label={find('chat.newChat')}
          icon="newFile"
          isOff={chat.isBlank}
          act={chat.newChat}
        />
      </span>
    </div>
  );
}

// What the bar needs of a mode's chat. `madeIn` gives the program or tune a message made.
function actionsOf<Message extends SavedMessage>(
  chat: { isBlank: boolean; newChat: () => void; messages: readonly Message[] },
  madeIn: (message: Message) => string | undefined,
): ChatActions {
  const messages = chat.messages.map((message) => ({ ...message, made: madeIn(message) }));
  return { isBlank: chat.isBlank, newChat: chat.newChat, messages };
}

/** Ask: one chat about the project, in four modes. Each mode keeps its own chat while Ask is open,
 * so switching back finds it as it was. A tool block opens Ask in its own mode. */
export function AskView({ api, toolWindow }: ToolProps): ReactNode {
  const [mode, setMode] = useState(() => modeOpenedFrom(api.program.read(), toolWindow.openedFrom));
  const [isSentOn, setIsSentOn] = useState(false);
  const check = useAiCheck(api);
  const helper = useChat<AssistantMessage>();
  const builder = useBuilderChat(api);
  const tune = useChat<TuneMessage>();
  const reflection = useReflectionChat(api, toolWindow);
  const chats: Record<AskMode, ChatActions> = {
    helper: actionsOf(helper, (message) => message.code),
    builder: actionsOf(builder.chat, (message) => message.code),
    tune: actionsOf(tune, (message) => message.abc),
    reflection: reflection.chat,
  };
  // The learner's own words go to the Builder, as if typed there.
  const sendToBuilder = (text: string) => {
    setMode('builder');
    setIsSentOn(true);
    builder.sendOn(text);
  };
  const pickMode = (picked: AskMode) => {
    setMode(picked);
    setIsSentOn(false);
  };
  const ask = useRef<HTMLDivElement>(null);
  const focusQuestion = useCallback(() => ask.current?.querySelector('textarea')?.focus(), []);
  return (
    <div ref={ask} className="ai-ask">
      <FirstNotice api={api} onClosed={focusQuestion} />
      <AskBar api={api} mode={mode} onMode={pickMode} chat={chats[mode]} />
      {mode === 'helper' && (
        <HelperChat api={api} check={check} chat={helper} sendToBuilder={sendToBuilder} />
      )}
      {mode === 'builder' && (
        <BuilderChat api={api} check={check} talk={builder} needsFocus={isSentOn} />
      )}
      {mode === 'tune' && (
        <TuneChat api={api} check={check} chat={tune} sendToBuilder={sendToBuilder} />
      )}
      {mode === 'reflection' && <ReflectionChat api={api} check={check} talk={reflection} />}
    </div>
  );
}
