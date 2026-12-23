import type { KeyboardEvent } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import { commandLetter } from '../command-letter';
import { isTyping } from '../window/window-keys';
import type { BlockEditor } from './block-editor';
import { listSelectedTops, selectAll } from './selection';
import {
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
} from './selection-actions';
import { hasSomethingOpen } from './workspace-keys';

/** What can be done to the selected blocks, by a key, the selection bar or a selected block's menu. */
export type SelectionAction = 'delete' | 'copy' | 'cut' | 'duplicate' | 'clear';

type Voice = Pick<Announcer, 'announce'>;

// Keys pressed with Ctrl or Cmd. `A` selects all; the others act on the selection.
const COMMAND_KEYS: Record<string, SelectionAction | 'all'> = {
  a: 'all',
  c: 'copy',
  x: 'cut',
  d: 'duplicate',
};

const PLAIN_KEYS: Record<string, SelectionAction> = {
  Delete: 'delete',
  Backspace: 'delete',
  Escape: 'clear',
};

function readSelectionKey(event: KeyboardEvent): SelectionAction | 'all' | undefined {
  if (event.altKey) return undefined;
  if (event.ctrlKey || event.metaKey) return COMMAND_KEYS[commandLetter(event)];
  return PLAIN_KEYS[event.key];
}

// What each action does to the selection, and the text key of the words the screen reader then hears.
const SELECTION_ACTIONS: Record<
  SelectionAction,
  { act: (editor: BlockEditor, tops: BlockId[]) => void; words: string }
> = {
  delete: { act: deleteSelection, words: 'access.selectionDeleted' },
  copy: {
    act: (editor, tops) => void copySelection(editor, tops),
    words: 'access.selectionCopied',
  },
  cut: { act: cutSelection, words: 'access.selectionCut' },
  duplicate: {
    act: (editor, tops) => void duplicateSelection(editor, tops),
    words: 'access.selectionDuplicated',
  },
  clear: {
    act: (editor) => {
      editor.view.setState({ selection: [] });
    },
    words: 'access.selectionCleared',
  },
};

/** Does one thing to every selected block, and says so. */
export function actOnSelection(
  editor: BlockEditor,
  announcer: Voice,
  action: SelectionAction,
): void {
  const { act, words } = SELECTION_ACTIONS[action];
  act(editor, listSelectedTops(editor.source.read(), editor.view.getState().selection));
  announcer.announce(editor.findText(words));
}

// Escape closes an open menu or picker first, then clears the selection, then leaves select mode.
function pressEscape(editor: BlockEditor, announcer: Voice, hasSelection: boolean): boolean {
  if (hasSomethingOpen(editor)) return false;
  if (hasSelection) {
    actOnSelection(editor, announcer, 'clear');
    return true;
  }
  if (!editor.workspace.getState().isSelecting) return false;
  editor.workspace.setState({ isSelecting: false });
  return true;
}

/** `Ctrl/Cmd A`, and Delete, copy, cut, duplicate and Escape on a selection. True when the key was used. */
// With nothing selected, the keys are left to the focused block.
export function pressSelectionKey(
  editor: BlockEditor,
  announcer: Voice,
  event: KeyboardEvent,
): boolean {
  if (isTyping(event.target) || editor.view.getState().openPicker !== undefined) return false;
  const key = readSelectionKey(event);
  if (key === undefined) return false;
  const project = editor.source.read();
  if (key === 'all') {
    event.preventDefault();
    selectAll(editor.view, project);
    return true;
  }
  const hasSelection = listSelectedTops(project, editor.view.getState().selection).length > 0;
  if (key === 'clear') {
    const isUsed = pressEscape(editor, announcer, hasSelection);
    if (isUsed) event.preventDefault();
    return isUsed;
  }
  if (!hasSelection) return false;
  event.preventDefault();
  actOnSelection(editor, announcer, key);
  return true;
}
