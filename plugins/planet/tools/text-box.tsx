import { useId } from 'react';
import type { ReactNode } from 'react';

type TextBoxProps = {
  label: string;
  value: string;
  change: (value: string) => void;
  mostChars: number;
  type?: 'text' | 'search';
  placeholder?: string;
  // A line under the box that says what fits in it.
  hint?: string;
  // Lets the browser or a password manager fill it in, like `username`.
  autoComplete?: string;
  isRequired?: boolean;
  isFirst?: boolean;
};

/** A text box with its label above it, stretched to its column. */
export function TextBox({
  label,
  value,
  change,
  mostChars,
  type = 'text',
  placeholder,
  hint,
  autoComplete,
  isRequired = false,
  isFirst = false,
}: TextBoxProps): ReactNode {
  const id = useId();
  return (
    <div className="planet-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={mostChars}
        placeholder={placeholder}
        autoComplete={autoComplete}
        // A username is not a sentence, so the phone's keyboard must not change it.
        autoCapitalize={autoComplete === undefined ? undefined : 'none'}
        spellCheck={autoComplete === undefined ? undefined : false}
        required={isRequired}
        autoFocus={isFirst}
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
      {hint !== undefined && (
        <p id={`${id}-hint`} className="planet-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
