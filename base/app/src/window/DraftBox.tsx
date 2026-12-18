import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useEnterKeys } from '@rbs/plugin-api';

type DraftBoxProps = {
  type: 'text' | 'number';
  label: string;
  // The value kept now, as text. When it changes, like after undo, the box shows it.
  kept: string;
  isAllowed: (typed: string) => boolean;
  keep: (typed: string) => void;
};

/** A box for a project setting: what is typed is kept once, when the box is left, Enter is pressed or Settings closes,
    so typing a value makes one undo step, not one per key. */
export function DraftBox({ type, label, kept, isAllowed, keep }: DraftBoxProps): ReactNode {
  const [draft, setDraft] = useState(kept);
  const [shownKept, setShownKept] = useState(kept);
  // Keeps the newest typing if Settings closes while the box still has focus.
  const keepLater = useRef<() => void>(() => undefined);
  useEffect(
    () => () => {
      keepLater.current();
    },
    [],
  );
  if (kept !== shownKept) {
    setShownKept(kept);
    setDraft(kept);
  }
  function keepDraft(): void {
    keepLater.current = () => undefined;
    if (draft !== kept && isAllowed(draft)) keep(draft);
  }
  const enterKeys = useEnterKeys(keepDraft);
  return (
    <input
      type={type}
      aria-label={label}
      aria-invalid={!isAllowed(draft)}
      step={type === 'number' ? 'any' : undefined}
      value={draft}
      onChange={(event) => {
        const typed = event.target.value;
        setDraft(typed);
        keepLater.current = () => {
          if (typed !== kept && isAllowed(typed)) keep(typed);
        };
      }}
      onBlur={keepDraft}
      {...enterKeys}
    />
  );
}
