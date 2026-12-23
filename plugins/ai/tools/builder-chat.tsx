import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { badAnswer } from '../ask-ai';
import { askBuilder } from '../ask-builder';
import type { BuilderMessage } from '../ask-builder';
import { builderStarterNames } from '../starter-names';
import { ChatWindow, sendingStarters } from './chat-window';
import type { ChatWords } from './chat-window';
import { ShownTextButton } from './made-card';
import type { AiCheck } from './use-ai-check';
import { useChat } from './use-chat';

/** The Builder's chat, sending to it, and whether the AI is fixing a program now. Ask keeps it, so
 * another mode can send a wish here. */
export function useBuilderChat(api: PluginApi) {
  const chat = useChat<BuilderMessage>();
  const [isFixing, setIsFixing] = useState(false);
  const send = (text: string) => {
    chat.send({ role: 'learner', text }, (messages, stop) => {
      setIsFixing(false);
      const onFixing = () => {
        setIsFixing(true);
      };
      // A step can break, like a rename when storage is full, and must not leave the chat thinking for good.
      return askBuilder(api, { messages, stop, onFixing }).catch(() => badAnswer(api));
    });
  };
  // A wish from another mode. While the Builder works, it waits in the box, under what is typed there.
  const sendOn = (text: string) => {
    if (chat.state.kind !== 'thinking') send(text);
    else chat.setDraft(chat.draft === '' ? text : `${chat.draft}\n${text}`);
  };
  return { chat, send, sendOn, isFixing };
}

type BuilderChatProps = {
  api: PluginApi;
  check: AiCheck;
  talk: ReturnType<typeof useBuilderChat>;
  // Another mode sent the learner here with a button that is gone now.
  needsFocus: boolean;
};

// What the app did, a line each, then the program as text for anyone who wants to read it.
function BuilderMade({ api, message }: { api: PluginApi; message: BuilderMessage }): ReactNode {
  const { steps = [], problem, code } = message;
  if (steps.length === 0 && code === undefined) return null;
  const find = (key: string) => api.text.find(key);
  return (
    <div className="ai-made">
      {steps.length > 0 && (
        <ul className="ai-steps" aria-label={find('builder.stepsLabel')}>
          {steps.map((step) => (
            <li key={step.words} className="ai-done" data-done={step.isDone}>
              <Icon name={step.isDone ? 'check' : 'close'} />
              {step.words}
            </li>
          ))}
        </ul>
      )}
      {problem !== undefined && <p className="ai-problem">{problem}</p>}
      {code !== undefined && (
        <ShownTextButton
          text={code}
          label={find('debug.codeLabel')}
          showWords={find('debug.showCode')}
        />
      )}
    </div>
  );
}

function builderWords(api: PluginApi): ChatWords {
  return {
    log: api.text.find('builder.log'),
    input: api.text.find('builder.wish'),
    example: api.text.find('builder.example'),
    note: api.text.find('builder.note'),
  };
}

/** Ask's Builder: say what you want, and it does it in the project itself: clears, makes, changes, tries, fixes and plays. */
export function BuilderChat({ api, check, talk, needsFocus }: BuilderChatProps): ReactNode {
  const { chat, send, isFixing } = talk;
  // The starters suit the project, which the Builder itself changes.
  useRedrawOnProjectChange(api);
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={chat}
      words={builderWords(api)}
      needsFocus={needsFocus}
      speakers={{ learner: api.text.find('chat.you'), ai: api.text.find('chat.ai') }}
      starters={sendingStarters(api, 'builder', builderStarterNames(api.program.read()), send)}
      workingWords={isFixing ? api.text.find('builder.fixing') : undefined}
      renderMade={(message) => <BuilderMade api={api} message={message} />}
      onSend={send}
    />
  );
}
