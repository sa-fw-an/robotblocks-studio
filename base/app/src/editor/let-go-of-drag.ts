import { useEffect } from 'react';
import type { BlockEditor } from './block-editor';
import { cancelDrag } from './drag-control';

/** Lets go of a drag when the project changes under it, or when Escape is pressed. The blocks stay where they were. */
export function useLetGoOfDrag(editor: BlockEditor): void {
  // The spots and the drawn blocks were worked out for the old project, so keyboard move mode ends the same way.
  useEffect(
    () =>
      editor.source.subscribe((update) => {
        if (update.kind !== 'renamed') cancelDrag(editor);
      }),
    [editor],
  );
}
