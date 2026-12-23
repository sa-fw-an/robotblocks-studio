import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';
import { IconButton } from '@rbs/plugin-api';
import { WindowCover } from './WindowCover';

type WindowDialogProps = {
  title: string;
  closeLabel: string;
  close: () => void;
  // Added after `rbs-dialog`, for a dialog with a look of its own, like the Plugins screen.
  className?: string;
  children: ReactNode;
};

function DialogPanel(props: WindowDialogProps): ReactNode {
  const { title, closeLabel, close, className } = props;
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useEffect(() => {
    dialog.current?.focus();
  }, []);
  function closeOnEscape(event: KeyboardEvent): void {
    // A part of the dialog, like a rename box, may use Escape first.
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // Escape here closes the dialog only; it must not also stop the program.
    event.preventDefault();
    close();
  }
  return (
    <div
      ref={dialog}
      tabIndex={-1}
      className={className === undefined ? 'rbs-dialog' : `rbs-dialog ${className}`}
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={closeOnEscape}
    >
      <div className="rbs-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <IconButton icon="close" label={closeLabel} onClick={close} />
      </div>
      {/* The body is what scrolls, so the keyboard can reach it and scroll it with the arrow keys. */}
      <div className="rbs-dialog-body" tabIndex={0}>
        {props.children}
      </div>
    </div>
  );
}

/** A dialog over the window, like My Projects. It takes focus when it opens and blocks what is behind it;
 * Escape or Close shuts it and gives focus back. */
export function WindowDialog(props: WindowDialogProps): ReactNode {
  return (
    <WindowCover close={props.close}>
      <DialogPanel {...props} />
    </WindowCover>
  );
}
