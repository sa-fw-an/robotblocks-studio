import { findFilePickers, unlessCancelled } from './file-pickers';
import type { FilePickers } from './file-pickers';

/** The file types the project file pickers offer: save files, and plain project data (05 §7). */
export const PROJECT_FILE_TYPES = '.rbs,.json';

/** A picked project file. Where the browser has file pickers, `handle` lets Save write back to it (10 §8). */
export type PickedFile = { file: File; handle: FileSystemFileHandle | undefined };

// The browser's plain file picker, for browsers without the newer pickers (Safari, Firefox).
function pickWithInput(): Promise<File | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = PROJECT_FILE_TYPES;
    input.addEventListener('change', () => {
      resolve(input.files?.[0]);
    });
    input.addEventListener('cancel', () => {
      resolve(undefined);
    });
    input.click();
  });
}

// The newer picker keeps a handle to the file. Undefined when the user cancels.
async function pickWithPicker(
  pickers: FilePickers,
  description: string,
): Promise<PickedFile | undefined> {
  const accept = { 'application/zip': ['.rbs'], 'application/json': ['.json'] };
  const handles = await unlessCancelled(pickers.open([{ description, accept }]));
  const handle = handles?.[0];
  if (handle === undefined) return undefined;
  return { file: await handle.getFile(), handle };
}

/** Asks for a project file, named `description` in the picker. Gives undefined when the user cancels. */
export async function pickProjectFile(description: string): Promise<PickedFile | undefined> {
  const pickers = findFilePickers();
  if (pickers !== undefined) return pickWithPicker(pickers, description);
  const file = await pickWithInput();
  return file === undefined ? undefined : { file, handle: undefined };
}
