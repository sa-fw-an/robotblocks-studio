import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { answerQuestion, findSensorState, firstQuestion, listenToQuestions } from './sensor-state';
import type { Question, SensorState } from './sensor-state';

// The look of the window's controls: 8 px corners, theme colours only (DESIGN-LANGUAGE.md).
const CONTROL_STYLE = {
  minHeight: '2rem',
  padding: '0 0.75rem',
  borderRadius: 'var(--rbs-radius-control)',
  border: '1px solid var(--ui-border)',
  font: 'inherit',
} as const;
const FORM_STYLE = { display: 'flex', alignItems: 'center', gap: '0.5rem' } as const;
const LABEL_STYLE = { color: 'var(--ui-text)', fontWeight: 600 } as const;
const INPUT_STYLE = { ...CONTROL_STYLE, background: 'var(--ui-bg)', color: 'var(--ui-text)' };
const BUTTON_STYLE = {
  ...CONTROL_STYLE,
  background: 'var(--ui-accent)',
  borderColor: 'var(--ui-accent)',
  color: 'var(--ui-textOnColor)',
};

type AskFormProps = { state: SensorState; question: Question; findText: (key: string) => string };

// A fresh form for each question, so the typed answer starts empty and the box takes the focus.
function AskForm({ state, question, findText }: AskFormProps): ReactNode {
  const [answer, setAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  const words = question.text.trim() === '' ? findText('ask-box.question') : question.text;
  return (
    <form
      style={FORM_STYLE}
      aria-label={findText('ask-box.label')}
      onSubmit={(event) => {
        event.preventDefault();
        answerQuestion(state, question.id, answer);
      }}
    >
      <label htmlFor={inputId} style={LABEL_STYLE}>
        {words}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        style={INPUT_STYLE}
        value={answer}
        onChange={(event) => {
          setAnswer(event.target.value);
        }}
      />
      <button type="submit" style={BUTTON_STYLE}>
        {findText('ask-box.ok')}
      </button>
    </form>
  );
}

/** The status bar piece: the question an `ask` block is waiting on, with a box to type the answer. */
export function AskBox({ api }: PieceProps): ReactNode {
  const state = findSensorState(api);
  const question = useSyncExternalStore(
    (listener) => listenToQuestions(state, listener),
    () => firstQuestion(state),
  );
  if (question === undefined) return null;
  return (
    <AskForm
      key={question.id}
      state={state}
      question={question}
      findText={(key) => api.text.find(key)}
    />
  );
}
