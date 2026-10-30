import { useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useContractOnClose } from './close-motion';
import { useFocusReturn } from './focus-return';

/** One of a dialog box's buttons: its words, and what pressing it does. */
export type DialogButton = { words: string; press: () => void };

/** What a dialog box shows: a title, its words or a text box, and one or two buttons. */
export type DialogBoxProps = {
  role: 'dialog' | 'alertdialog';
  title: string;
  children: ReactNode;
  confirm: DialogButton;
  // With no cancel, Escape presses confirm, like "OK, close".
  cancel?: DialogButton;
  // A confirm that can't be undone, like Delete, is drawn in the error colour, and Cancel takes the focus.
  isDestructive?: boolean;
};

function DialogButtons({ confirm, cancel, isDestructive = false }: DialogBoxProps): ReactNode {
  return (
    <div className="rbs-dialog-box-buttons">
      {cancel !== undefined && (
        <button type="button" autoFocus={isDestructive} onClick={cancel.press}>
          {cancel.words}
        </button>
      )}
      <button
        type="submit"
        className={isDestructive ? 'is-destructive' : 'is-primary'}
        autoFocus={!isDestructive}
      >
        {confirm.words}
      </button>
    </div>
  );
}

/** A small dialog in the middle of the window, over a soft dim; a sheet on a phone. Escape cancels (09 §10.1). */
export function DialogBox(props: DialogBoxProps): ReactNode {
  const titleId = useId();
  const bodyId = useId();
  const layer = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useContractOnClose(layer);
  function cancelOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape answers this dialog only; it must not also close the screen under it or stop the program.
    event.preventDefault();
    event.stopPropagation();
    (props.cancel ?? props.confirm).press();
  }
  // Drawn on the page itself, so no panel it opened from can clip it or cover it.
  return createPortal(
    <div ref={layer} className="rbs-dialog-layer">
      <form
        className="rbs-dialog rbs-dialog-box"
        role={props.role}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={cancelOnEscape}
        onSubmit={(event) => {
          event.preventDefault();
          props.confirm.press();
        }}
      >
        <h2 id={titleId}>{props.title}</h2>
        <div id={bodyId} className="rbs-dialog-box-body">
          {props.children}
        </div>
        <DialogButtons {...props} />
      </form>
    </div>,
    document.body,
  );
}
