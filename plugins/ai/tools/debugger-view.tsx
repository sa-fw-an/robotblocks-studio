import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { debugBody } from '../debug-question';
import { findLastFailure } from '../run-failures';
import { AnswerText } from './answer-text';
import { QuestionForm } from './question-form';
import { statusWords } from './status-words';
import { useAiCheck } from './use-ai-check';
import { useAsk } from './use-ask';

/** The AI Debugger: sends the program, its last error and a question, and shows a hint that explains. */
export function DebuggerView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const { asking, ask } = useAsk(api, '/ai/debug');
  const failure = findLastFailure();
  const find = (key: string) => api.text.find(key);
  const hint = asking.kind === 'answered' ? asking.answer.answer : undefined;
  return (
    <div className="rbs-tool-stack ai">
      <p>{find(failure === undefined ? 'debug.noError' : 'debug.hasError')}</p>
      <QuestionForm
        words={{
          label: find('debug.question'),
          example: find('debug.example'),
          button: find('debug.ask'),
        }}
        canAskEmpty={true}
        isOff={check.kind !== 'on' || asking.kind === 'asking'}
        onAsk={(question) => {
          ask(debugBody(api.program.read(), failure, question));
        }}
      />
      <p role="status">{statusWords(api, check, asking, 'debug.answered')}</p>
      {typeof hint === 'string' && <AnswerText text={hint} />}
    </div>
  );
}
