import type { KeyboardEvent } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import { isTyping } from '../access/workspace-keys';
import type { BlockEditor } from './block-editor';
import { listSelectedTops, selectAll } from './selection';
import {
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
} from './selection-actions';
import { hasSomethingOpen } from './workspace-keys';

type SelectionKey = 'delete' | 'copy' | 'cut' | 'duplicate' | 'clear';

// Keys pressed with Ctrl or Cmd (08 §13.3). `A` selects all; the others act on the selection.
const COMMAND_KEYS: Record<string, SelectionKey | 'all'> = {
  a: 'all',
  c: 'copy',
  x: 'cut',
  d: 'duplicate',
};

const PLAIN_KEYS: Record<string, SelectionKey> = {
  Delete: 'delete',
  Backspace: 'delete',
  Escape: 'clear',
};

function readSelectionKey(event: KeyboardEvent): SelectionKey | 'all' | undefined {
  if (event.altKey) return undefined;
  if (event.ctrlKey || event.metaKey) return COMMAND_KEYS[event.key.toLowerCase()];
  return PLAIN_KEYS[event.key];
}

// What each key does to the selection, and the text key of the words the screen reader then hears (08 §14).
const SELECTION_ACTIONS: Record<
  SelectionKey,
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

/** `Ctrl/Cmd A`, and Delete, copy, cut, duplicate and Escape on a selection (08 §8, §13.3). True when the key was used. */
// With nothing selected, the keys are left to the focused block.
export function pressSelectionKey(
  editor: BlockEditor,
  announcer: Pick<Announcer, 'announce'>,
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
  const tops = listSelectedTops(project, editor.view.getState().selection);
  // Escape closes an open menu or picker before it clears the selection (09 §7.1).
  if (tops.length === 0 || (key === 'clear' && hasSomethingOpen(editor))) return false;
  event.preventDefault();
  SELECTION_ACTIONS[key].act(editor, tops);
  announcer.announce(editor.findText(SELECTION_ACTIONS[key].words));
  return true;
}
