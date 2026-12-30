import { useContext, useEffect, useId } from 'react';
import { PickerWordsContext } from './picker-words';
import type { TypedValue } from './typed-value';

type TypedValueBoxProps = {
  typed: TypedValue;
  label?: string;
  inputMode?: 'decimal' | 'text';
};

/** A text box with OK. Enter or OK commits; a problem shows below and the slot keeps its value. */
export function TypedValueBox({ typed, label, inputMode = 'text' }: TypedValueBoxProps) {
  const { findText, announcer } = useContext(PickerWordsContext);
  const problemId = useId();
  const hasProblem = typed.problem !== undefined;
  // The problem is said through the one announcer, not by a live region of its own.
  useEffect(() => {
    if (typed.problem !== undefined) announcer.announce(typed.problem, 'assertive');
  }, [typed.problem, announcer]);
  return (
    <form
      className="rbs-picker-row"
      onSubmit={(event) => {
        event.preventDefault();
        typed.commitText();
      }}
    >
      <input
        className="rbs-picker-input"
        aria-label={label ?? findText('pickers.typeValue')}
        aria-invalid={hasProblem}
        aria-describedby={hasProblem ? problemId : undefined}
        inputMode={inputMode}
        value={typed.text}
        onChange={(event) => {
          typed.change(event.target.value);
        }}
        // Typing replaces the old value.
        onFocus={(event) => {
          event.target.select();
        }}
        autoFocus
      />
      <button type="submit" className="rbs-picker-button">
        {findText('pickers.ok')}
      </button>
      {hasProblem && (
        <p id={problemId} className="rbs-picker-problem">
          {typed.problem}
        </p>
      )}
    </form>
  );
}
