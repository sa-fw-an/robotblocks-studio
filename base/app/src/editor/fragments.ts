import type { BlockId, EditStep, Position, Project, ProjectBlock } from '@rbs/plugin-api';
import { copyBlocks, pasteFragment, ProjectFileError } from '@rbs/program';
import type { Paste, PasteSetup, ProgramSetup } from '@rbs/program';
import type { ReportedProblem } from '../window/open-report';

const ID_LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 6;

/** A short random block id. Ids only need to be unique inside one project, so callers skip taken ones (05 §3.1). */
export function makeBlockId(): BlockId {
  const numbers = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  return [...numbers].map((number) => ID_LETTERS[number % ID_LETTERS.length]).join('');
}

/** Copy and paste as the Program's fragment text, so ids, files and missing plugins are handled one way (05 §10). */
export type Fragments = {
  /** Each block with everything below and inside it, as fragment text. A stack top keeps its place; any other block is at 0, 0. */
  copy(project: Project, tops: readonly BlockId[]): string;
  /** The one edit step that adds fragment text as new stacks with new ids, the first at `at`; undefined if it isn't a fragment. */
  paste(text: string, at: Position, label: string): Promise<EditStep | undefined>;
  /** The fragment's blocks with new ids, ready to drag in like a palette's: a My Block (08 §9). Undefined if it isn't a fragment. */
  toNewBlocks(
    text: string,
    project: Project,
  ): { top: BlockId; blocks: Record<BlockId, ProjectBlock> } | undefined;
};

// The added blocks of a paste step, by their new ids; its first new stack's top is the top.
function newBlocksOf(step: EditStep) {
  const blocks: Record<BlockId, ProjectBlock> = {};
  let top: BlockId | undefined;
  for (const change of step.changes) {
    if (change.kind === 'addBlock') blocks[change.id] = change.block;
    if (change.kind === 'addStack') top ??= change.stack.top;
  }
  return top === undefined ? undefined : { top, blocks };
}

/** What copy and paste need: the Program's setup, the project now, the file hashes stored in this browser, and the open report. */
export type FragmentParts = {
  setup: ProgramSetup;
  readProject: () => Project;
  storedAssetHashes: () => Promise<ReadonlySet<string>>;
  // A paste runs the same open check as a file, so what it finds is shown the same way (05 §10).
  reportProblems: (problems: readonly ReportedProblem[]) => void;
};

// Over the project's block limit the Program refuses the paste, so nothing is added (05 §13).
function pasteWithinLimit(
  setup: ProgramSetup,
  incoming: { text: string; target: Project; pasteSetup: PasteSetup },
  onRefused: () => void,
): Paste | undefined {
  try {
    return pasteFragment(incoming.text, incoming.target, setup, incoming.pasteSetup);
  } catch (error) {
    if (!(error instanceof ProjectFileError) || error.problem !== 'tooManyBlocks') throw error;
    onRefused();
    return undefined;
  }
}

/** Makes copy and paste for one workspace. The join makes it once. */
export function makeFragments(parts: FragmentParts): Fragments {
  return {
    copy: (project, tops) => copyBlocks(project, tops, parts.setup),
    async paste(text, at, label) {
      const storedAssetHashes = await parts.storedAssetHashes();
      // Read after the wait, so the step fits the project as it is now.
      const target = parts.readProject();
      const pasteSetup = { label, at, makeId: makeBlockId, storedAssetHashes };
      const pasted = pasteWithinLimit(parts.setup, { text, target, pasteSetup }, () => {
        parts.reportProblems([{ kind: 'tooManyBlocks' }]);
      });
      if (pasted !== undefined && pasted.problems.length > 0) parts.reportProblems(pasted.problems);
      return pasted?.step;
    },
    // Read like a paste, so upgrades and new ids work one way; a My Block keeps no pictures or sounds.
    // It draws pictures too, so a project too full for it just shows none, without a report.
    toNewBlocks(text, project) {
      const pasteSetup = {
        label: '',
        at: { x: 0, y: 0 },
        makeId: makeBlockId,
        storedAssetHashes: new Set<string>(),
      };
      const pasted = pasteWithinLimit(
        parts.setup,
        { text, target: project, pasteSetup },
        () => undefined,
      );
      return pasted === undefined ? undefined : newBlocksOf(pasted.step);
    },
  };
}
