import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import type { ProjectUpdate } from '../project-source';
import type { BlockEditor } from './block-editor';
import { closeEverything } from './workspace-keys';

// Whatever is open or selected belongs to a block, so it goes too: no key may then change a block nobody sees.
function hideBlocks(editor: BlockEditor): void {
  closeEverything(editor);
  editor.view.setState({ selection: [], focus: undefined });
  editor.workspace.setState({
    isHidingBlocks: true,
    isTrashOpen: false,
    isSelecting: false,
    savingBlock: undefined,
  });
}

/** Shows the blocks again after `hideOrShowBlocks` hid them. */
export function showBlocks(editor: BlockEditor): void {
  editor.workspace.setState({ isHidingBlocks: false });
}

/** Alt H and the Hide blocks button: hides every block, to perform or look at the drawing, or shows them again.
 * Only the view changes, never the project. */
export function hideOrShowBlocks(editor: BlockEditor): void {
  if (editor.workspace.getState().isHidingBlocks) showBlocks(editor);
  else hideBlocks(editor);
}

// A program that changes its own blocks while it runs leaves them hidden; an edit someone makes shows them.
function bringsBlocksBack(update: ProjectUpdate): boolean {
  if (update.kind === 'changed') return update.change.source !== 'run';
  return update.kind === 'opened';
}

/** Hidden blocks come back when someone edits, drags or places a block, so nobody works on blocks they can't see. */
export function useShowBlocksForWork(editor: BlockEditor): void {
  const { moveStore } = useAccess().state;
  useEffect(
    () =>
      moveStore.subscribe(({ move }) => {
        if (move !== undefined) showBlocks(editor);
      }),
    [editor, moveStore],
  );
  useEffect(
    () =>
      editor.source.subscribe((update) => {
        if (bringsBlocksBack(update)) showBlocks(editor);
      }),
    [editor],
  );
  useEffect(
    () =>
      editor.workspace.subscribe((state) => {
        if (state.isHidingBlocks && state.drag !== undefined) showBlocks(editor);
      }),
    [editor],
  );
}

/** Says when the blocks hide and when they show again, however it happened. */
export function useAnnounceHiddenBlocks(editor: BlockEditor): void {
  const { announcer } = useAccess().state;
  useEffect(
    () =>
      editor.workspace.subscribe((state, before) => {
        if (state.isHidingBlocks === before.isHidingBlocks) return;
        const words = state.isHidingBlocks ? 'access.blocksHidden' : 'access.blocksShown';
        announcer.announce(editor.findText(words));
      }),
    [editor, announcer],
  );
}
