/** The file types the project file pickers offer: save files, and plain project data (05 §7). */
export const PROJECT_FILE_TYPES = '.rbs,.json';

/** Asks for a project file with the browser's own file picker, for Ctrl/Cmd+O. Gives undefined when the user cancels. */
export function pickProjectFile(): Promise<File | undefined> {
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
