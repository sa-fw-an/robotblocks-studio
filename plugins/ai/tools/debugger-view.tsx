import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { askAssistant } from '../ask-assistant';
import type { AssistantMessage } from '../ask-assistant';
import { ChatWindow } from './chat-window';
import { MadeCard } from './made-card';
import { PutQuestion } from './put-question';
import { usePutProgram } from './use-put-program';
import { useAiCheck } from './use-ai-check';
import { useChat } from './use-chat';

function ProgramCard(props: {
  api: PluginApi;
  message: AssistantMessage;
  onPut: (code: string) => void;
}) {
  const { api, message } = props;
  const code = message.code;
  if (code === undefined) return null;
  const problem = message.problem;
  return (
    <MadeCard
      text={code}
      textLabel={api.text.find('debug.codeLabel')}
      putWords={api.text.find('chat.put')}
      showWords={api.text.find('debug.showCode')}
      problem={
        problem === undefined
          ? undefined
          : api.text.find('debug.cantRead').replace('{problem}', () => problem)
      }
      onPut={() => {
        props.onPut(code);
      }}
    />
  );
}

/** The AI Debugger: a chat that answers questions about the program, gives hints for its bugs, and
 * makes or changes a whole program from a wish, to put in the project. */
export function DebuggerView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const chat = useChat<AssistantMessage>();
  const put = usePutProgram(api);
  const find = (key: string) => api.text.find(key);
  return (
    <>
      <ChatWindow
        api={api}
        check={check}
        chat={chat}
        words={{
          log: find('debug.log'),
          intro: find('debug.intro'),
          input: find('debug.question'),
          example: find('debug.example'),
        }}
        speakers={{ learner: find('chat.you'), ai: find('chat.ai') }}
        said={put.said}
        renderMade={(message) => (
          <ProgramCard
            api={api}
            message={message}
            onPut={(code) => {
              put.start(code, () => {
                chat.changeMessage(message, { ...message, isPut: true });
              });
            }}
          />
        )}
        onSend={(text) => {
          put.forget();
          chat.send({ role: 'learner', text }, (sent) => askAssistant(api, sent));
        }}
      />
      {put.question !== undefined && <PutQuestion api={api} question={put.question} />}
    </>
  );
}
