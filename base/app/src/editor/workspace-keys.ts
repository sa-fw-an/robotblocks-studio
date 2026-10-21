import type { KeyboardEvent } from 'react';
import { copyToClipboard, pasteClipboard } from './block-actions';
import type { BlockEditor } from './block-editor';
import { cancelDrag } from './drag-control';
import { toWorld } from './workspace-view';

function isTyping(target: EventTarget): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

function viewMiddle(editor: BlockEditor): { x: number; y: number } {
  const rect = editor.elements.workspace?.getBoundingClientRect();
  const middle = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
  return toWorld(editor.workspace.getState().camera, middle);
}

/** The editor's own keys in the workspace: copy, paste and Escape. Ignored while a text box has focus (08 §13.3). */
export function pressWorkspaceKey(editor: BlockEditor, event: KeyboardEvent): void {
  if (isTyping(event.target)) return;
  const hasCommandKey = event.ctrlKey || event.metaKey;
  const focused = editor.view.getState().focus?.block;
  if (hasCommandKey && event.key === 'c' && focused !== undefined) {
    copyToClipboard(editor, focused);
    return;
  }
  if (hasCommandKey && event.key === 'v') {
    pasteClipboard(editor, viewMiddle(editor));
    return;
  }
  if (event.key !== 'Escape') return;
  cancelDrag(editor);
  editor.workspace.setState({ menu: undefined, helpBlock: undefined, warningBlock: undefined });
  editor.view.setState({ openPicker: undefined });
}
