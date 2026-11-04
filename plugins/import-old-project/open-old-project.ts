import { keepFiles } from './kept-files';
import type { StoreFile } from './kept-files';
import { convertOldProject } from './old-project';
import { readOldFile } from './read-old-file';
import { describeConversion } from './report-words';
import type { FindText } from './report-words';

/** A file the user opened: its name and its bytes. */
export type OpenedFile = { name: string; bytes: Uint8Array };

/** What opening a file gives the app: our project file's text and title, or the text key of a problem.
 * `notes` are lines for the open report; the base's opener result doesn't have them yet. */
export type OpenedProject =
  | { kind: 'project'; text: string; title?: string; notes?: string[] }
  | { kind: 'handled' }
  | { kind: 'problem'; key: string };

// Four random 32-bit numbers in hex make a project id like the app's own: p_ and 32 letters.
const ID_PARTS = 4;
const HEX_LETTERS_PER_PART = 8;

function newProjectId(): string {
  const parts = crypto.getRandomValues(new Uint32Array(ID_PARTS));
  const hex = Array.from(parts, (part) => part.toString(16).padStart(HEX_LETTERS_PER_PART, '0'));
  return `p_${hex.join('')}`;
}

/** Turns an old project file into our project file's text, keeping its pictures and sounds with `store`,
 * with report lines in this plugin's words, found by `findText`. */
export async function openOldProject(
  file: OpenedFile,
  store: StoreFile,
  findText: FindText,
): Promise<OpenedProject> {
  const read = readOldFile(file.name, file.bytes);
  if ('problem' in read) return { kind: 'problem', key: `import-old-project.${read.problem}` };
  const files = await keepFiles(read.blocks, store);
  const details = { id: newProjectId(), title: read.title, now: new Date().toISOString() };
  const converted = convertOldProject(read.blocks, files, details);
  const text = JSON.stringify(converted.project);
  return {
    kind: 'project',
    text,
    title: read.title,
    notes: describeConversion(converted, findText),
  };
}
