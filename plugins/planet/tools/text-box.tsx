import { useId } from 'react';
import type { ReactNode } from 'react';

type TextBoxProps = {
  label: string;
  value: string;
  change: (value: string) => void;
  mostChars: number;
  type?: 'text' | 'search';
  placeholder?: string;
};

/** A text box with its label above it, stretched to its column. */
export function TextBox({
  label,
  value,
  change,
  mostChars,
  type = 'text',
  placeholder,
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
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    </div>
  );
}
