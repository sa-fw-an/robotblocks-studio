import { useEffect, useState } from 'react';
import type { PluginApi } from './api';

/** Draws the calling tool view again after each change to the project, undo and redo included. */
export function useRedrawOnProjectChange(api: Pick<PluginApi, 'messages'>): void {
  const [, setChangeCount] = useState(0);
  useEffect(
    () =>
      api.messages.on('program.changed', () => {
        setChangeCount((count) => count + 1);
      }),
    [api],
  );
}
