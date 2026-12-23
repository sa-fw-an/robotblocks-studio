import { useEffect } from 'react';
import type { BlockEditor } from './block-editor';
import { cancelDrag, followChange } from './drag-control';

/** Lets go of a drag when the held blocks change under it, another project opens, or when Escape is pressed. The blocks stay where they were. */
export function useLetGoOfDrag(editor: BlockEditor): void {
  // Other people may be editing the project too, so a change to other blocks must not end a drag.
  useEffect(
    () =>
      editor.source.subscribe((update) => {
        if (update.kind === 'changed') followChange(editor, update.change);
        else if (update.kind === 'opened') cancelDrag(editor);
      }),
    [editor],
  );
  // A drag can leave the focus outside the workspace, so Escape is heard first, before it would stop the run.
  useEffect(() => {
    function pressEscape(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || editor.workspace.getState().drag === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      cancelDrag(editor);
    }
    window.addEventListener('keydown', pressEscape, true);
    return () => {
      window.removeEventListener('keydown', pressEscape, true);
    };
  }, [editor]);
}
