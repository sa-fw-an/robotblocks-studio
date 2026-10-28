import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { listSelectedBlocks } from './selection';

/** Says how many blocks are selected each time the selection grows or shrinks, through the app's one announcer (08 §14). */
export function useAnnounceSelection(editor: BlockEditor): void {
  const { announcer } = useAccess().state;
  useEffect(
    () =>
      editor.view.subscribe((state, before) => {
        if (state.selection === before.selection || state.selection.length === 0) return;
        const count = listSelectedBlocks(editor.source.read(), state.selection).size;
        const words =
          count === 1
            ? editor.findText('access.selectedOne')
            : fillWords(editor.findText('access.selectedMany'), { count });
        announcer.announce(words);
      }),
    [editor, announcer],
  );
}
