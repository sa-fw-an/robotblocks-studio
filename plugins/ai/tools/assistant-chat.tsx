import type { ReactNode } from 'react';
import { Icon, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { askAssistant } from '../ask-assistant';
import type { AssistantMessage, LearnLink } from '../ask-assistant';
import { starterNames } from '../starter-names';
import { findLastFailure } from '../run-failures';
import { ChatWindow, sendingStarters } from './chat-window';
import type { ChatWords } from './chat-window';
import { MadeCard } from './made-card';
import type { AiCheck } from './use-ai-check';
import type { useChat } from './use-chat';
import { usePutProgram } from './use-put-program';

type HelperChatProps = {
  api: PluginApi;
  check: AiCheck;
  chat: ReturnType<typeof useChat<AssistantMessage>>;
};

type ProgramCardProps = {
  api: PluginApi;
  message: AssistantMessage;
  put: ReturnType<typeof usePutProgram>;
  onPut: () => void;
};

function ProgramCard({ api, message, put, onPut }: ProgramCardProps): ReactNode {
  const { code, problem } = message;
  if (code === undefined) return null;
  return (
    <MadeCard
      api={api}
      text={code}
      textLabel={api.text.find('debug.codeLabel')}
      showWords={api.text.find('debug.showCode')}
      problem={
        problem === undefined
          ? undefined
          : api.text.find('debug.cantRead').replace('{problem}', () => problem)
      }
      isPut={message.isPut === true}
      asksWhere={put.asksWhere}
      onPut={(way) => {
        put.put(code, way, onPut);
      }}
    />
  );
}

// Words that offer a change come with no program yet: the button asks for it, as if the learner said yes.
function MakeChange({ api, onAsk }: { api: PluginApi; onAsk: () => void }): ReactNode {
  return (
    <div className="ai-made">
      <div className="ai-made-row">
        <button type="button" className="rbs-tool-main" onClick={onAsk}>
          <Icon name="blocks" />
          {api.text.find('debug.makeChange')}
        </button>
      </div>
    </div>
  );
}

// Checked places to learn more, under the words, never inside them. They open in a new tab.
function LearnLinks({ api, links }: { api: PluginApi; links: readonly LearnLink[] }): ReactNode {
  if (links.length === 0) return null;
  return (
    <div className="ai-links">
      <span>{api.text.find('chat.learnMore')}</span>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

type HelperMadeProps = ProgramCardProps & { onAskChange: () => void };

// Under an answer: its links, then Make this change, or the program to put in the project.
function HelperMade(props: HelperMadeProps): ReactNode {
  const { api, message } = props;
  return (
    <>
      <LearnLinks api={api} links={message.links ?? []} />
      {message.canChange === true && message.code === undefined ? (
        <MakeChange api={api} onAsk={props.onAskChange} />
      ) : (
        <ProgramCard {...props} />
      )}
    </>
  );
}

function helperWords(api: PluginApi): ChatWords {
  return {
    log: api.text.find('debug.log'),
    input: api.text.find('debug.question'),
    example: api.text.find('debug.example'),
  };
}

/** Ask's Helper: a chat that answers questions about the program, gives hints for its bugs, and
 * makes or changes a whole program from a wish, to put in the project. */
export function HelperChat({ api, check, chat }: HelperChatProps): ReactNode {
  const put = usePutProgram(api);
  // The starters suit the project, which can change while Ask sits beside it.
  useRedrawOnProjectChange(api);
  const starters = starterNames(api.program.read(), findLastFailure() !== undefined);
  const send = (text: string) => {
    put.forget();
    chat.send({ role: 'learner', text }, (sent, stop) => askAssistant(api, sent, stop));
  };
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={chat}
      words={helperWords(api)}
      speakers={{ learner: api.text.find('chat.you'), ai: api.text.find('chat.ai') }}
      said={put.said}
      starters={sendingStarters(api, 'helper', starters, send)}
      renderMade={(message) => (
        <HelperMade
          api={api}
          message={message}
          put={put}
          onAskChange={() => {
            send(api.text.find('debug.makeChangeWords'));
          }}
          onPut={() => {
            chat.changeMessage(message, { ...message, isPut: true });
          }}
        />
      )}
      onSend={send}
    />
  );
}
