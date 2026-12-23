import type { ReactNode } from 'react';

type NumberBoxProps = {
  label: string;
  start: number;
  readNumber: (typed: string) => number | undefined;
  onPick: (number: number) => void;
};

// Only a number `readNumber` accepts reaches the row, on Enter or when the focus leaves: one edit step, not one per key.
/** A box for one number of a row, like its octave or its hertz. */
export function NumberBox(props: NumberBoxProps): ReactNode {
  const pick = (typed: string) => {
    const number = props.readNumber(typed);
    if (number !== undefined && number !== props.start) props.onPick(number);
  };
  return (
    <input
      type="number"
      defaultValue={props.start}
      aria-label={props.label}
      onBlur={(event) => {
        pick(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') pick(event.currentTarget.value);
      }}
    />
  );
}
