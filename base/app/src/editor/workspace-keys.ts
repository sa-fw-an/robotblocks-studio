import type { KeyboardEvent } from 'react';
import { commandLetter } from '../command-letter';
import { isTyping } from '../window/window-keys';
import { copyToClipboard, pasteClipboard } from './block-actions';
import type { BlockEditor } from './block-editor';
import { cancelDrag } from './drag-control';
import { pressStackArrowKey } from './stack-arrow-keys';
import { pressViewKey } from './view-keys';
import { toWorld } from './workspace-view';

function viewMiddle(editor: BlockEditor): { x: number; y: number } {
  const rect = editor.elements.workspace?.getBoundingClientRect();
  const middle = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
  return toWorld(editor.workspace.getState().camera, middle);
}

/** Whether a drag, menu, bubble or picker is open. Escape closes it first; only then does Escape reach the app's Stop key. */
export function hasSomethingOpen(editor: BlockEditor): boolean {
  const view = editor.workspace.getState();
  const isOpen = [view.drag, view.menu, view.helpBlock, view.warningBlock].some(
    (open) => open !== undefined,
  );
  return isOpen || editor.view.getState().openPicker !== undefined;
}

/** Lets go of a drag, and closes the open menu, bubble and picker. */
export function closeEverything(editor: BlockEditor): void {
  cancelDrag(editor);
  editor.workspace.setState({ menu: undefined, helpBlock: undefined, warningBlock: undefined });
  editor.view.setState({ openPicker: undefined });
}

// Gives back true when the key was copy or paste. A key the editor uses is marked as used.
function pressCopyKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (!event.ctrlKey && !event.metaKey) return false;
  const letter = commandLetter(event);
  const focused = editor.view.getState().focus?.block;
  if (letter === 'c' && focused !== undefined) {
    event.preventDefault();
    void copyToClipboard(editor, focused);
    return true;
  }
  if (letter !== 'v') return false;
  event.preventDefault();
  void pasteClipboard(editor, viewMiddle(editor));
  return true;
}

/** The editor's own keys in the workspace: copy, paste, Shift + arrows, the view keys and Escape. Ignored while a text box has focus. */
export function pressWorkspaceKey(editor: BlockEditor, event: KeyboardEvent): void {
  if (isTyping(event.target) || pressCopyKey(editor, event)) return;
  if (pressStackArrowKey(editor, event) || pressViewKey(editor, event)) return;
  if (event.key !== 'Escape' || !hasSomethingOpen(editor)) return;
  event.preventDefault();
  closeEverything(editor);
}
