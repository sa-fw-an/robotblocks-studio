import { useEffect } from 'react';
import type { ToolWindow } from './tools';

/** Marks the calling tool as holding unsaved work while this is true, like while it records. */
export function useUnsavedWork(toolWindow: ToolWindow, hasUnsavedWork: boolean): void {
  useEffect(() => {
    toolWindow.setUnsavedWork(hasUnsavedWork);
  }, [hasUnsavedWork]);
}
