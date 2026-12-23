import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { listSelectedBlocks } from './selection';

/** How many blocks are selected, in words. */
export function selectedWords(findText: FindText, count: number): string {
  if (count === 1) return findText('access.selectedOne');
  return fillWords(findText('access.selectedMany'), { count });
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
