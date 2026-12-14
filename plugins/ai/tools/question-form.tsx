import { useState } from 'react';
import type { ReactNode } from 'react';

// The server takes a question of up to 500 characters.
const MOST_QUESTION_CHARACTERS = 500;

/** The words a question form shows: the box's label, an example in it, and its button. */
type QuestionWords = { label: string; example: string; button: string };

type QuestionFormProps = {
  words: QuestionWords;
  isOff: boolean;
  onAsk: (question: string) => void;
};

/** A one-line question box and its button. Enter asks too. */
export function QuestionForm({ words, isOff, onAsk }: QuestionFormProps): ReactNode {
  const [question, setQuestion] = useState('');
  return (
    <form
      className="rbs-tool-stack ai-form"
      onSubmit={(event) => {
        event.preventDefault();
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
        <button type="submit" className="rbs-tool-main" disabled={isOff}>
          {words.button}
        </button>
      </div>
    </form>
  );
}
