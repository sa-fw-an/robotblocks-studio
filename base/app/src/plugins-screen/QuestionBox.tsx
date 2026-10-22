import { useId } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useFocusReturn } from '../focus-return';

type QuestionBoxProps = {
  lines: readonly string[];
  yesWords: string;
  noWords: string;
  answer: (isYes: boolean) => void;
};

type AnswerButtonsProps = Omit<QuestionBoxProps, 'lines'>;

// Yes takes focus, as a question does when it shows (09 §10.1).
function AnswerButtons({ yesWords, noWords, answer }: AnswerButtonsProps): ReactNode {
  return (
    <div className="rbs-question-buttons">
      <button
        autoFocus
        type="button"
        onClick={() => {
          answer(true);
        }}
      >
        {yesWords}
      </button>
      <button
        type="button"
        onClick={() => {
          answer(false);
        }}
      >
        {noWords}
      </button>
    </div>
  );
}

/** A small question with two buttons. It takes focus, and Escape answers No (09 §10.1). */
export function QuestionBox({ lines, yesWords, noWords, answer }: QuestionBoxProps): ReactNode {
  const linesId = useId();
  useFocusReturn();
  function answerNoOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape answers this question only; it must not also close the screen or stop the program.
    event.preventDefault();
    event.stopPropagation();
    answer(false);
  }
  return (
    <div
      className="rbs-question"
      role="alertdialog"
      aria-labelledby={linesId}
      onKeyDown={answerNoOnEscape}
    >
      <div id={linesId}>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <AnswerButtons yesWords={yesWords} noWords={noWords} answer={answer} />
    </div>
  );
}
