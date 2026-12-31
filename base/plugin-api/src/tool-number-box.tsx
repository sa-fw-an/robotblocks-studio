import { useState } from 'react';
import type { ReactNode } from 'react';
import { useEnterKeys } from './enter-keys';

/** What a tool's number box shows, and what it does with a typed number. */
export type ToolNumberBoxProps = {
  // Its name for screen readers. Leave it out when a `<label>` around the box names it.
  label?: string;
  value: number;
  // The number the typed text stands for, or undefined to refuse it and show the old one again.
  read: (typed: string) => number | undefined;
  // Only for a number that is not the one shown already.
  onPick: (value: number) => void;
  min?: number;
  max?: number;
  className?: string;
  isDisabled?: boolean;
};

/** A box for a typed number. It counts when the box is left or Enter is pressed, so typing 12 doesn't stop at 1. */
export function ToolNumberBox(props: ToolNumberBoxProps): ReactNode {
  // Undefined while nobody is typing, so the box follows `value`.
  const [typed, setTyped] = useState<string>();
  const takeTyped = () => {
    if (typed === undefined) return;
    setTyped(undefined);
    const picked = props.read(typed);
    if (picked !== undefined && picked !== props.value) props.onPick(picked);
  };
  const enterKeys = useEnterKeys(takeTyped);
  return (
    <input
      type="number"
      className={props.className}
      aria-label={props.label}
      min={props.min}
      max={props.max}
      disabled={props.isDisabled}
      value={typed ?? props.value}
      onChange={(event) => {
        setTyped(event.target.value);
      }}
      onBlur={takeTyped}
      {...enterKeys}
    />
  );
}
