import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { AnswerText } from './answer-text';
import { QuestionForm } from './question-form';
import { statusWords } from './status-words';
import { TalkLog } from './talk-log';
import { useAiCheck } from './use-ai-check';
import { useReflection } from './use-reflection';

type Talk = ReturnType<typeof useReflection>;

function Summary(props: { api: PluginApi; summary: string; onRestart: () => void }) {
  return (
    <section className="rbs-tool-stack ai-form" aria-labelledby="ai-summary">
      <h3 id="ai-summary">{props.api.text.find('reflect.summary')}</h3>
      <AnswerText text={props.summary} />
      <div className="rbs-tool-row">
        <button type="button" onClick={props.onRestart}>
          {props.api.text.find('reflect.again')}
        </button>
      </div>
    </section>
  );
}

// Before the talk: a button to start it. During it: the answer box and Sum up. After it: the summary.
function TalkControls({ api, talk, isOff }: { api: PluginApi; talk: Talk; isOff: boolean }) {
  const find = (key: string) => api.text.find(key);
  if (talk.summary !== undefined) {
    return <Summary api={api} summary={talk.summary} onRestart={talk.restart} />;
  }
  if (talk.messages.length === 0) {
    return (
      <div className="rbs-tool-row">
        <button type="button" className="rbs-tool-main" disabled={isOff} onClick={talk.start}>
          {find('reflect.start')}
        </button>
      </div>
    );
  }
  return (
    <>
      <QuestionForm
        key={talk.messages.length}
        words={{ label: find('reflect.answer'), example: '', button: find('reflect.send') }}
        canAskEmpty={false}
        isOff={isOff}
        onAsk={talk.answer}
      />
      <div className="rbs-tool-row">
        <button type="button" disabled={isOff || !talk.canSumUp} onClick={talk.sumUp}>
          {find('reflect.sumUp')}
        </button>
      </div>
    </>
  );
}

/** AI Reflection: after making a project, a short talk with a mentor about it, then a summary. */
export function ReflectionView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const talk = useReflection(api);
  const isOff = check.kind !== 'on' || talk.asking.kind === 'asking';
  const answered = talk.summary === undefined ? 'reflect.answered' : 'reflect.summed';
  return (
    <div className="rbs-tool-stack ai">
      <p>{api.text.find('reflect.intro')}</p>
      <TalkLog api={api} messages={talk.messages} />
      <TalkControls api={api} talk={talk} isOff={isOff} />
      <p role="status">{statusWords(api, check, talk.asking, answered)}</p>
    </div>
  );
}
