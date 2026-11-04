import type { ListedOpener } from '@rbs/kernel';
import { findFilePickers, unlessCancelled } from './file-pickers';
import type { FilePickers } from './file-pickers';

/** Our own project file endings: save files, and plain project data (05 §7). */
export const PROJECT_ENDINGS: readonly string[] = ['.rbs', '.json'];

/** The endings the open pickers offer: our projects', then every ending the plugins' file openers read. */
export function listOpenEndings(openers: readonly ListedOpener[]): string[] {
  const openerEndings = openers.flatMap(({ opener }) => opener.extensions);
  return [...new Set([...PROJECT_ENDINGS, ...openerEndings])];
}

/** A picked file. Where the browser has file pickers, `handle` lets Save write back to it (10 §8). */
export type PickedFile = { file: File; handle: FileSystemFileHandle | undefined };

// The browser's plain file picker, for browsers without the newer pickers (Safari, Firefox).
function pickWithInput(endings: readonly string[]): Promise<File | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = endings.join(',');
    input.addEventListener('change', () => {
      resolve(input.files?.[0]);
    });
    input.addEventListener('cancel', () => {
      resolve(undefined);
    });
    input.click();
  });
}

// The newer picker wants a file type for each ending. Other files are plain bytes to it.
function acceptFor(endings: readonly string[]): Record<string, string[]> {
  const others = endings.filter((ending) => !PROJECT_ENDINGS.includes(ending));
  const accept = { 'application/zip': ['.rbs'], 'application/json': ['.json'] };
  return others.length === 0 ? accept : { ...accept, 'application/octet-stream': others };
}

// The newer picker keeps a handle to the file. Undefined when the user cancels.
async function pickWithPicker(
  pickers: FilePickers,
  description: string,
  endings: readonly string[],
): Promise<PickedFile | undefined> {
  const types = [{ description, accept: acceptFor(endings) }];
  const handles = await unlessCancelled(pickers.open(types));
  const handle = handles?.[0];
  if (handle === undefined) return undefined;
  return { file: await handle.getFile(), handle };
}

/** Asks for a file with one of these endings, named `description` in the picker. Gives undefined when the user cancels. */
export async function pickFileToOpen(
  description: string,
  endings: readonly string[],
): Promise<PickedFile | undefined> {
  const pickers = findFilePickers();
  if (pickers !== undefined) return pickWithPicker(pickers, description, endings);
  const file = await pickWithInput(endings);
  return file === undefined ? undefined : { file, handle: undefined };
}
