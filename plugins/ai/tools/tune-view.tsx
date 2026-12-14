import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { addTune } from '../tune-song';
import { QuestionForm } from './question-form';
import { statusWords } from './status-words';
import { useAiCheck } from './use-ai-check';
import { useAsk } from './use-ask';

/** The tune the model made, as ABC text a keyboard can scroll, and the button that adds it. */
function MadeTune({ api, abc, onAdd }: { api: PluginApi; abc: string; onAdd: () => void }) {
  return (
    <>
      <pre className="ai-tune" aria-label={api.text.find('tune.abc')} tabIndex={0}>
        {abc}
      </pre>
      <div className="rbs-tool-row">
        <button type="button" className="rbs-tool-main" onClick={onAdd}>
          {api.text.find('tune.add')}
        </button>
      </div>
    </>
  );
}

/** The AI Tune Maker: a tune from a few words, shown in ABC notation, then added as blocks. */
export function TuneView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const { asking, ask } = useAsk(api, '/ai/tune');
  // What adding the tune said, until the next tune is asked for.
  const [addedWords, setAddedWords] = useState<string | undefined>();
  const find = (key: string) => api.text.find(key);
  const abc = asking.kind === 'answered' ? asking.answer.abc : undefined;
  return (
    <div className="rbs-tool-stack ai">
      <QuestionForm
        words={{
          label: find('tune.wish'),
          example: find('tune.example'),
          button: find('tune.make'),
        }}
        canAskEmpty={false}
        isOff={check.kind !== 'on' || asking.kind === 'asking'}
        onAsk={(wish) => {
          setAddedWords(undefined);
          ask({ wish });
        }}
      />
      <p role="status">{addedWords ?? statusWords(api, check, asking, 'tune.made')}</p>
      {typeof abc === 'string' && (
        <MadeTune
          api={api}
          abc={abc}
          onAdd={() => {
            setAddedWords(addTune(api, abc));
          }}
        />
      )}
    </div>
  );
}
