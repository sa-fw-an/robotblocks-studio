import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import type { BlockEditor } from './block-editor';
import { failureSentence } from './run-feedback';

/** Says each new red error out loud, through the app's one announcer. Errors cut in, so they are assertive (08 §14). */
export function useAnnounceFailures(editor: BlockEditor): void {
  const { announcer } = useAccess().state;
  useEffect(
    () =>
      editor.feedback.store.subscribe((state, before) => {
        for (const [block, failure] of Object.entries(state.failures)) {
          if (before.failures[block] !== undefined) continue;
          const words = failureSentence(editor.findText, editor.findLook, failure);
          announcer.announce(words, 'assertive');
        }
      }),
    [editor, announcer],
  );
}
