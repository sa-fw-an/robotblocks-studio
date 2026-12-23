import { useEffect, useState } from 'react';
import type { BlockEditor } from './block-editor';

/** The workspace's size on the page, in px. */
export type Size = { width: number; height: number };

/** The workspace's size, drawn again each time it changes, as when the side panel opens. Zero until it is measured. */
export function useWorkspaceSize(editor: BlockEditor): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const element = editor.elements.workspace;
    if (element === null) return undefined;
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [editor]);
  return size;
}
