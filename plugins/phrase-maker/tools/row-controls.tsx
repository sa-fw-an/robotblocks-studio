import type { ReactNode } from 'react';

type ChoiceProps = {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onPick: (value: string) => void;
};

/** A drop-down list for one part of a row, like its pitch name or its drum. */
export function Choice(props: ChoiceProps): ReactNode {
  return (
    <select
      aria-label={props.label}
      value={props.value}
      onChange={(event) => {
        props.onPick(event.currentTarget.value);
      }}
    >
      {props.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

type NumberBoxProps = {
  label: string;
  start: number;
  readNumber: (typed: string) => number | undefined;
  onPick: (number: number) => void;
};

// The box keeps what is typed; only a number `readNumber` accepts reaches the row, so a half-typed one changes nothing.
/** A box for one number of a row, like its octave or its hertz. */
export function NumberBox(props: NumberBoxProps): ReactNode {
  return (
    <input
      type="number"
      defaultValue={props.start}
      aria-label={props.label}
      onChange={(event) => {
        const number = props.readNumber(event.currentTarget.value);
        if (number !== undefined) props.onPick(number);
      }}
    />
  );
}
