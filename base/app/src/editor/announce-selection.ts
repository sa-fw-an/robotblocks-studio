import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { findBox } from './find-box';
import { listSelectedBlocks } from './selection';

/** How many blocks are selected, in words. */
export function selectedWords(findText: FindText, count: number): string {
  if (count === 1) return findText('access.selectedOne');
  return fillWords(findText('access.selectedMany'), { count });
}

/** Lets go of a selected block that is no longer drawn, like one inside a block that was just collapsed:
 * no key may then change a block nobody sees. */
export function useDropHiddenSelection(editor: BlockEditor): void {
  useEffect(
    () =>
      editor.source.subscribe(() => {
        const { selection } = editor.view.getState();
        if (selection.length === 0) return;
        const layouts = editor.layoutsFor(editor.source.read());
        const drawn = selection.filter((id) => findBox(layouts, id) !== undefined);
        if (drawn.length < selection.length) editor.view.setState({ selection: drawn });
      }),
    [editor],
  );
}

/** Says how many blocks are selected each time the selection grows or shrinks, through the app's one announcer. */
export function useAnnounceSelection(editor: BlockEditor): void {
  const { announcer } = useAccess().state;
  useEffect(
    () =>
      editor.view.subscribe((state, before) => {
        if (state.selection === before.selection || state.selection.length === 0) return;
        const count = listSelectedBlocks(editor.source.read(), state.selection).size;
        announcer.announce(selectedWords(editor.findText, count));
      }),
    [editor, announcer],
  );
}
