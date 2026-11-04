import type { OpenedFile, OpenerResult } from '@rbs/plugin-api';
import { keepFiles } from './kept-files';
import type { StoreFile } from './kept-files';
import { convertOldProject } from './old-project';
import { readOldFile } from './read-old-file';
import { describeConversion } from './report-words';
import type { FindText } from './report-words';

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
): Promise<OpenerResult> {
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
    reportLines: describeConversion(converted, findText),
  };
}
