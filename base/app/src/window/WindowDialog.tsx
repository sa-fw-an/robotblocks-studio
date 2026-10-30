import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';
import { IconButton } from '@rbs/plugin-api';

type WindowDialogProps = {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
};

/** A dialog over the window, like My Projects. It takes focus when it opens; Escape or Close shuts it and gives focus back (09 §5, §13.1). */
export function WindowDialog({ title, closeLabel, close, children }: WindowDialogProps): ReactNode {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useEffect(() => {
    dialog.current?.focus();
  }, []);
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape here closes the dialog only; it must not also stop the program (09 §7.1).
    event.preventDefault();
    close();
  }
  return (
    <div
      ref={dialog}
      tabIndex={-1}
      className="rbs-dialog"
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={closeOnEscape}
    >
      <div className="rbs-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <IconButton icon="close" label={closeLabel} onClick={close} />
      </div>
      {children}
    </div>
  );
}
