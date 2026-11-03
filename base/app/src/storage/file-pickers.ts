/** One kind of file a picker offers, like "RobotBlocks project" with its file extensions. */
type FilePickerType = { description: string; accept: Record<string, string[]> };
type WriteAccess = { mode: 'readwrite' };

// Chrome and Edge's file pickers and file permissions, which TypeScript's browser types leave out (10 §8).
// Other browsers have no pickers, so the window's two are optional.
declare global {
  interface Window {
    showOpenFilePicker?: (options: { types: FilePickerType[] }) => Promise<FileSystemFileHandle[]>;
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: FilePickerType[];
    }) => Promise<FileSystemFileHandle>;
  }
  interface FileSystemHandle {
    queryPermission(access: WriteAccess): Promise<PermissionState>;
    requestPermission(access: WriteAccess): Promise<PermissionState>;
  }
}

/** The browser's open and save file pickers, where it has them (Chrome, Edge). Elsewhere files are uploaded and downloaded. */
export type FilePickers = {
  open: (types: FilePickerType[]) => Promise<FileSystemFileHandle[]>;
  save: (suggestedName: string, types: FilePickerType[]) => Promise<FileSystemFileHandle>;
};

/** The pickers, or undefined in a browser without them. Found by looking for them, never by the browser's name (10 §8). */
export function findFilePickers(): FilePickers | undefined {
  const { showOpenFilePicker, showSaveFilePicker } = window;
  if (showOpenFilePicker === undefined || showSaveFilePicker === undefined) return undefined;
  // Called on the window, since a picker called on its own is refused.
  return {
    open: (types) => showOpenFilePicker.call(window, { types }),
    save: (suggestedName, types) => showSaveFilePicker.call(window, { suggestedName, types }),
  };
}

/** Gives undefined when the user closes a picker, which the browser reports as an AbortError. Other errors go on. */
export async function unlessCancelled<Result>(
  picking: Promise<Result>,
): Promise<Result | undefined> {
  try {
    return await picking;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return undefined;
    throw error;
  }
}

const WRITE_ACCESS: WriteAccess = { mode: 'readwrite' };

/** Whether the user lets the app write to this file. After a restart the browser asks again (10 §8). */
export async function mayWrite(handle: FileSystemFileHandle): Promise<boolean> {
  if ((await handle.queryPermission(WRITE_ACCESS)) === 'granted') return true;
  return (await handle.requestPermission(WRITE_ACCESS)) === 'granted';
}
