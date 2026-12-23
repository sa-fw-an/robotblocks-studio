import { useState } from 'react';
import type { DragEvent } from 'react';

// Only a drag that carries files is the window's: dragged text and anything else go on as before.
function isFileDrag(event: DragEvent): boolean {
  return event.dataTransfer.types.includes('Files');
}

/** The window's drop handlers: a dropped file opens, only the first when several are dropped, and
 * `data-file-over` is set while a file is held over the window, for the drop highlight. */
export function useFileDrop(openFile: (file: File) => void) {
  const [isFileOver, setIsFileOver] = useState(false);
  return {
    'data-file-over': isFileOver ? '' : undefined,
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!isFileDrag(event)) return;
      // Without this the browser would show the file itself, in place of the app.
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setIsFileOver(true);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      // Moving from one part of the window to another is not leaving it.
      const { relatedTarget, currentTarget } = event;
      if (relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) return;
      setIsFileOver(false);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      setIsFileOver(false);
      // A tool that takes files, like one that imports them, may have used this one already.
      if (event.defaultPrevented || !isFileDrag(event)) return;
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file !== undefined) openFile(file);
    },
  };
}
