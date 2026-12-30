import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useBlockBehindDialog } from './block-behind';
import { useContractOnClose } from './close-motion';
import { useCloseOnBack } from './close-on-back';
import { useFocusReturn } from './focus-return';
import { IconButton } from './icons';

/** One of a dialog box's buttons: its words, and what pressing it does. */
export type DialogButton = { words: string; press: () => void };

/** What a dialog box shows: a title, its words or a text box, and one to three buttons. */
export type DialogBoxProps = {
  role: 'dialog' | 'alertdialog';
  title: string;
  children: ReactNode;
  confirm: DialogButton;
  // With no cancel, Escape presses confirm, like "OK, close".
  cancel?: DialogButton;
  // A second answer beside confirm, like Merge beside Replace.
  other?: DialogButton;
  // A confirm that can't be undone, like Delete, is drawn in the error colour, and Cancel takes the focus.
  isDestructive?: boolean;
  // The name of a close button (an X) beside the title. It does what Escape does. Left out, there is none.
  closeWords?: string;
  // Escape does nothing, for words that show only once and must not go by accident.
  ignoresEscape?: boolean;
};

function DialogButtons({
  confirm,
  cancel,
  other,
  isDestructive = false,
}: DialogBoxProps): ReactNode {
  const isThree = cancel !== undefined && other !== undefined;
  return (
    <div className={`rbs-dialog-box-buttons${isThree ? ' is-three' : ''}`}>
      {cancel !== undefined && (
        <button type="button" onClick={cancel.press}>
          {cancel.words}
        </button>
      )}
      {other !== undefined && (
        <button type="button" onClick={other.press}>
          {other.words}
        </button>
      )}
      <button type="submit" className={isDestructive ? 'is-destructive' : 'is-primary'}>
        {confirm.words}
      </button>
    </div>
  );
}

type DialogTopProps = DialogBoxProps & { titleId: string; close: () => void };

function DialogTop({ titleId, title, closeWords, close }: DialogTopProps): ReactNode {
  return (
    <div className="rbs-dialog-box-top">
      <h2 id={titleId}>{title}</h2>
      {closeWords !== undefined && <IconButton icon="close" label={closeWords} onClick={close} />}
    </div>
  );
}

// It takes the focus as it opens: a text box first, with its words chosen so typing replaces them, else the main answer, else Cancel, which comes first
// when the answer can't be undone.
function focusFirstAnswer(layer: HTMLElement): void {
  const answer =
    layer.querySelector('input') ??
    layer.querySelector<HTMLElement>('.is-primary') ??
    layer.querySelector<HTMLElement>('.rbs-dialog-box-buttons button');
  answer?.focus();
  if (answer instanceof HTMLInputElement) answer.select();
}

// Escape answers the dialog, also with the focus on Stop or on nothing. Gives back what hears it inside.
function useEscape(layer: RefObject<HTMLElement | null>, press: () => void) {
  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  useEffect(() => {
    function pressIfLost(event: globalThis.KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // Another dialog box opened over this one, and answers first.
      if (layer.current?.inert === true) return;
      event.preventDefault();
      latest.current();
    }
    document.addEventListener('keydown', pressIfLost);
    return () => {
      document.removeEventListener('keydown', pressIfLost);
    };
  }, [layer]);
  return (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    // Escape answers this dialog only; it must not also close the screen under it or stop the program.
    event.preventDefault();
    event.stopPropagation();
    press();
  };
}

/** A small dialog in the middle of the window, over a soft dim; a sheet on a phone. Escape and the browser's Back cancel.
 * What is behind it waits, all but Stop. */
export function DialogBox(props: DialogBoxProps): ReactNode {
  const titleId = useId();
  const bodyId = useId();
  const layer = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useBlockBehindDialog(layer);
  useEffect(() => {
    if (layer.current !== null) focusFirstAnswer(layer.current);
  }, []);
  useContractOnClose(layer);
  const closing = props.cancel ?? props.confirm;
  const cancel = () => {
    if (props.ignoresEscape !== true) closing.press();
  };
  const cancelOnEscape = useEscape(layer, cancel);
  useCloseOnBack(cancel);
  // Drawn on the page itself, so no panel it opened from can clip it or cover it.
  return createPortal(
    <div ref={layer} className="rbs-dialog-layer">
      <form
        className="rbs-dialog rbs-dialog-box"
        // The browser's own bubble may speak another language than the app, so each form says what is missing.
        noValidate
        role={props.role}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={cancelOnEscape}
        onSubmit={(event) => {
          event.preventDefault();
          props.confirm.press();
        }}
      >
        <DialogTop {...props} titleId={titleId} close={closing.press} />
        <div id={bodyId} className="rbs-dialog-box-body">
          {props.children}
        </div>
        <DialogButtons {...props} />
      </form>
    </div>,
    document.body,
  );
}
