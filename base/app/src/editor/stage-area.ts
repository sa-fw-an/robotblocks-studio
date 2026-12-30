import { useEffect, useState } from 'react';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import { findStageArea } from './block-in-view';

/** Where the stage window covers the workspace, measured again each time it moves, changes size, minimizes or comes back. */
export function useStageArea(editor: BlockEditor): Area | undefined {
  const [, setChanges] = useState(0);
  useEffect(() => {
    const stage = document.getElementById('rbs-stage');
    if (stage === null) return undefined;
    // The window glides into its corner, so it is measured once it is there.
    const observer = new MutationObserver(() => {
      const glides = stage.getAnimations().map((animation) => animation.finished);
      void Promise.allSettled(glides).then(() => {
        setChanges((count) => count + 1);
      });
    });
    observer.observe(stage, { attributes: true });
    return () => {
      observer.disconnect();
    };
  }, []);
  return findStageArea(editor);
}
