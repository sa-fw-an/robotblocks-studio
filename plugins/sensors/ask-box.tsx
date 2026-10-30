import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { answerQuestion, findSensorState, firstQuestion, listenToQuestions } from './sensor-state';
import type { Question, SensorState } from './sensor-state';

type AskDialogProps = { state: SensorState; question: Question; findText: (key: string) => string };

// A fresh dialog for each question, so the typed answer starts empty and the box takes the focus.
// Cancel answers with nothing typed, so the waiting block goes on (09 §10.1).
function AskDialog({ state, question, findText }: AskDialogProps): ReactNode {
  const [answer, setAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  const words = question.text.trim() === '' ? findText('ask-box.question') : question.text;
  return (
    <DialogBox
      role="dialog"
      title={findText('ask-box.label')}
      confirm={{
        words: findText('ask-box.ok'),
        press: () => {
          answerQuestion(state, question.id, answer);
        },
      }}
      cancel={{
        words: findText('ask-box.cancel'),
        press: () => {
          answerQuestion(state, question.id, '');
        },
      }}
    >
      <label htmlFor={inputId}>{words}</label>
      <input
        ref={inputRef}
        id={inputId}
        value={answer}
        onChange={(event) => {
          setAnswer(event.target.value);
        }}
      />
    </DialogBox>
  );
}

/** The status bar piece: the question an `ask` block is waiting on, in a dialog with a box to type the answer. */
export function AskBox({ api }: PieceProps): ReactNode {
  const state = findSensorState(api);
  const question = useSyncExternalStore(
    (listener) => listenToQuestions(state, listener),
    () => firstQuestion(state),
  );
  if (question === undefined) return null;
  return (
    <AskDialog
      key={question.id}
      state={state}
      question={question}
      findText={(key) => api.text.find(key)}
    />
  );
}
