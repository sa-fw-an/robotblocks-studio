import { listFileOpeners } from '@rbs/kernel';
import type { ListedOpener, Registry } from '@rbs/kernel';
import type { OpenedFile, OpenerResult } from '@rbs/plugin-api';
import { ProjectFileError } from '@rbs/program';
import type { OpenProblem } from '@rbs/program';
import type { FindText } from '../find-text';
import type { OpenReport } from '../window/open-report';
import { openProjectBytes, openProjectFile } from './open-choice';
import type { FileOpening } from './open-choice';
import { PROJECT_ENDINGS } from './pick-file';
import type { PickedFile } from './pick-file';
import type { ChooseForSameProject } from './project-files';
import { summaryOf, withField } from './project-store';

/** A file a plugin's opener couldn't open, with that plugin's words for why. */
export class OpenerProblem extends Error {
  readonly words: string;

  constructor(words: string) {
    super(`A plugin couldn't open the file: ${words}`);
    this.words = words;
  }
}

/** What opening any file needs: what opening a project needs, the plugins' file openers, the words, and the open report for their lines. */
export type AnyFileOpening = FileOpening & {
  openers: readonly ListedOpener[];
  findText: FindText;
  openReport: Pick<OpenReport, 'showPluginLines'>;
};

type OpeningParts = Pick<AnyFileOpening, 'storage' | 'findText' | 'mergeSpot' | 'openReport'> & {
  registry: Pick<Registry, 'fileOpeners'>;
};

/** What opening any file needs, from the screen's parts and its "Replace or merge?" question. */
export function makeAnyFileOpening(
  parts: OpeningParts,
  askHowToOpen: AnyFileOpening['askHowToOpen'],
): AnyFileOpening {
  const { storage, findText, mergeSpot, openReport } = parts;
  const openers = listFileOpeners(parts.registry);
  return { storage, askHowToOpen, mergeSpot, findText, openReport, openers };
}

/** An opener's answer, with the plugin that gave it, so a problem key finds that plugin's words. */
type OpenerAnswer = { plugin: string; result: OpenerResult };

function hasEnding(fileName: string, endings: readonly string[]): boolean {
  const name = fileName.toLowerCase();
  return endings.some((ending) => name.endsWith(ending));
}

/** Asks the openers for this file's ending in load order. The first answer that isn't a problem wins;
 * if all are problems, the first problem. Undefined when no opener reads this ending. */
async function askOpeners(
  openers: readonly ListedOpener[],
  file: OpenedFile,
): Promise<OpenerAnswer | undefined> {
  let firstProblem: OpenerAnswer | undefined;
  for (const { plugin, opener } of openers) {
    if (!hasEnding(file.name, opener.extensions)) continue;
    const result = await opener.open(file);
    if (result.kind !== 'problem') return { plugin, result };
    firstProblem ??= { plugin, result };
  }
  return firstProblem;
}

// The plugin's title replaces the file's own, when the text is a project with an id to put it in.
function withTitle(projectText: string, title: string | undefined): string {
  if (title === undefined || summaryOf(projectText) === undefined) return projectText;
  return withField(projectText, 'title', title);
}

// Made from another kind of file, the project has no file of ours to write back to, so Save makes a new one.
async function openMadeProject(
  opening: AnyFileOpening,
  made: { text: string; title?: string; reportLines?: string[] },
  fileName: string,
  choose: ChooseForSameProject,
): Promise<OpenProblem[] | undefined> {
  const bytes = new TextEncoder().encode(withTitle(made.text, made.title));
  const project = { bytes, title: made.title ?? fileName, handle: undefined };
  const problems = await openProjectBytes(opening, project, choose);
  // The open check's report came with the opened message, before this await ended, so the plugin's lines go under it.
  if (problems !== undefined && made.reportLines !== undefined && made.reportLines.length > 0) {
    opening.openReport.showPluginLines(made.reportLines);
  }
  return problems;
}

/** Opens any file the user chose or dropped: our own projects as always, other files through the plugins'
 * openers. Gives back what the open check found, an empty list when a plugin showed the file itself, or undefined on Cancel. */
export async function openAnyFile(
  opening: AnyFileOpening,
  picked: PickedFile,
  choose: ChooseForSameProject,
): Promise<OpenProblem[] | undefined> {
  const { file } = picked;
  if (hasEnding(file.name, PROJECT_ENDINGS)) return openProjectFile(opening, picked, choose);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const answer = await askOpeners(opening.openers, { name: file.name, bytes });
  if (answer === undefined) throw new ProjectFileError('notAProject');
  const { plugin, result } = answer;
  if (result.kind === 'problem') {
    throw new OpenerProblem(opening.findText(`${plugin}.${result.key}`));
  }
  if (result.kind === 'handled') return [];
  return openMadeProject(opening, result, file.name, choose);
}
