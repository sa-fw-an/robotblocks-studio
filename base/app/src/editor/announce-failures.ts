import { useEffect } from 'react';
import { useAccess } from '../access/access-provider';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { failureWords } from './run-feedback';

/** Says each new red error out loud, through the app's one announcer. Errors cut in, so they are assertive (08 §14). */
export function useAnnounceFailures(editor: BlockEditor): void {
  const { announcer } = useAccess().state;
  useEffect(
    () =>
      editor.feedback.store.subscribe((state, before) => {
        for (const [block, failure] of Object.entries(state.failures)) {
          if (before.failures[block] !== undefined) continue;
          const label = editor.findLook(failure.blockName)?.text.label ?? failure.blockName;
          const problem = failureWords(editor.findText, failure);
          const words = fillWords(editor.findText('access.failed'), { block: label, problem });
          announcer.announce(words, 'assertive');
        }
      }),
    [editor, announcer],
  );
}
