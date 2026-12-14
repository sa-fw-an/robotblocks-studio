import { useState } from 'react';
import type { ReactNode } from 'react';

// The server takes a question of up to 500 characters.
const MOST_QUESTION_CHARACTERS = 500;

/** The words a question form shows: the box's label, an example in it, and its button. */
type QuestionWords = { label: string; example: string; button: string };

type QuestionFormProps = {
  words: QuestionWords;
  isOff: boolean;
  // The AI Debugger may be asked with an empty box; the other tools need words.
  canAskEmpty: boolean;
  onAsk: (question: string) => void;
};

/** A one-line question box and its button. Enter asks too. Its button is off while the box is empty, unless `canAskEmpty`. */
export function QuestionForm({ words, isOff, canAskEmpty, onAsk }: QuestionFormProps): ReactNode {
  const [question, setQuestion] = useState('');
  const isAskable = !isOff && (canAskEmpty || question.trim() !== '');
  return (
    <form
      className="rbs-tool-stack ai-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isAskable) return;
        onAsk(question);
      }}
    >
      <label className="ai-field">
        {words.label}
        <input
          type="text"
          value={question}
          maxLength={MOST_QUESTION_CHARACTERS}
          placeholder={words.example}
          onChange={(event) => {
            setQuestion(event.target.value);
          }}
        />
      </label>
      <div className="rbs-tool-row">
        <button type="submit" className="rbs-tool-main" disabled={!isAskable}>
          {words.button}
        </button>
      </div>
    </form>
  );
}
