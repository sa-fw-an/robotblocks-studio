import { useContext, useId } from 'react';
import { PickerWordsContext } from './picker-words';
import type { TypedValue } from './typed-value';

type TypedValueBoxProps = {
  typed: TypedValue;
  label?: string;
  inputMode?: 'decimal' | 'text';
};

/** A text box with OK. Enter or OK commits; a problem shows below and keeps the last good value (08 §11.1). */
export function TypedValueBox({ typed, label, inputMode = 'text' }: TypedValueBoxProps) {
  const { findText } = useContext(PickerWordsContext);
  const problemId = useId();
  const hasProblem = typed.problem !== undefined;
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
        autoFocus
      />
      <button type="submit" className="rbs-picker-button">
        {findText('pickers.ok')}
      </button>
      {hasProblem && (
        <p id={problemId} role="alert" className="rbs-picker-problem">
          {typed.problem}
        </p>
      )}
    </form>
  );
}
