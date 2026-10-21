import { useContext, useId } from 'react';
import type { CSSProperties } from 'react';
import {
  BUTTON_STYLE,
  PROBLEM_STYLE,
  ROW_STYLE,
  TOUCH_TARGET_PX,
  themeColor,
} from './picker-styles';
import { PickerWordsContext } from './picker-words';
import type { TypedValue } from './typed-value';

const INPUT_STYLE: CSSProperties = {
  minHeight: TOUCH_TARGET_PX,
  width: '8em',
  font: 'inherit',
  color: themeColor('text'),
  background: themeColor('panel'),
  border: `1px solid ${themeColor('border')}`,
  borderRadius: 4,
};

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
      style={ROW_STYLE}
      onSubmit={(event) => {
        event.preventDefault();
        typed.commitText();
      }}
    >
      <input
        style={INPUT_STYLE}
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
      <button type="submit" style={BUTTON_STYLE}>
        {findText('pickers.ok')}
      </button>
      {hasProblem && (
        <p id={problemId} role="alert" style={PROBLEM_STYLE}>
          {typed.problem}
        </p>
      )}
    </form>
  );
}
