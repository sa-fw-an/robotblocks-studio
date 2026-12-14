import { useId } from 'react';
import type { ReactNode } from 'react';

type TextBoxProps = {
  label: string;
  value: string;
  change: (value: string) => void;
  mostChars: number;
  type?: 'text' | 'search';
};

/** A text box with its label above or beside it. */
export function TextBox({
  label,
  value,
  change,
  mostChars,
  type = 'text',
}: TextBoxProps): ReactNode {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={mostChars}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    </>
  );
}
