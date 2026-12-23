import type { BlockId, EditStep, Position, Project, ProjectBlock } from '@rbs/plugin-api';
import { applyStep, copyBlocks, pasteFragment, ProjectFileError } from '@rbs/program';
import type { Paste, PasteSetup, ProgramSetup } from '@rbs/program';
import type { ReportedProblem } from '../window/open-report';

const ID_LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 6;

/** A short random block id. Ids only need to be unique inside one project, so a paste skips taken ones. */
export function makeBlockId(): BlockId {
  const numbers = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  return [...numbers].map((number) => ID_LETTERS[number % ID_LETTERS.length]).join('');
}

/** A new block id that no block of the project has. */
export function makeFreeBlockId(project: Project): BlockId {
  let id = makeBlockId();
  while (id in project.blocks) id = makeBlockId();
  return id;
}

/** One fragment text to paste, and where its first stack lands. */
type PastePiece = { text: string; at: Position };

/** Copy and paste as the Program's fragment text, so ids, files and missing plugins are handled one way. */
export type Fragments = {
  /** Each block with everything below and inside it, as fragment text. A stack top keeps its place; any other block is at 0, 0. */
  copy(project: Project, tops: readonly BlockId[]): string;
  /** The one edit step that adds fragment text as new stacks with new ids, the first at `at`; undefined if it isn't a fragment. */
  paste(text: string, at: Position, label: string): Promise<EditStep | undefined>;
  /** Like `paste` for several fragment texts, each at its own place, all in one edit step; undefined if any fails. */
  pasteMany(pieces: readonly PastePiece[], label: string): Promise<EditStep | undefined>;
  /** The fragment's blocks with new ids, ready to drag in like a palette's: a My Block. Undefined if it isn't a fragment. */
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
  // A paste runs the same open check as a file, so what it finds is shown the same way.
  reportProblems: (problems: readonly ReportedProblem[]) => void;
};

// Over the project's block limit the Program refuses the paste, so nothing is added.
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

// One paste onto `target`, reporting what its open check finds.
function pasteOnto(
  parts: FragmentParts,
  target: Project,
  pasteSetup: PasteSetup,
  text: string,
): EditStep | undefined {
  const pasted = pasteWithinLimit(parts.setup, { text, target, pasteSetup }, () => {
    parts.reportProblems([{ kind: 'tooManyBlocks' }]);
  });
  if (pasted !== undefined && pasted.problems.length > 0) parts.reportProblems(pasted.problems);
  return pasted?.step;
}

// Each piece is pasted onto the project as the pieces before it left it, so their changes join
// into one step that still applies in order: new ids, stack places and plugin data all fit.
async function pasteMany(parts: FragmentParts, pieces: readonly PastePiece[], label: string) {
  const storedAssetHashes = await parts.storedAssetHashes();
  // Read after the wait, so the step fits the project as it is now.
  let target = parts.readProject();
  const joined: EditStep = { label, source: 'user', changes: [], focus: [] };
  for (const { text, at } of pieces) {
    const pasteSetup = { label, at, makeId: makeBlockId, storedAssetHashes };
    const step = pasteOnto(parts, target, pasteSetup, text);
    if (step === undefined) return undefined;
    target = applyStep(target, step, parts.setup);
    joined.changes.push(...step.changes);
    joined.focus.push(...step.focus);
  }
  return joined;
}

/** Makes copy and paste for one workspace. The join makes it once. */
export function makeFragments(parts: FragmentParts): Fragments {
  return {
    copy: (project, tops) => copyBlocks(project, tops, parts.setup),
    paste: (text, at, label) => pasteMany(parts, [{ text, at }], label),
    pasteMany: (pieces, label) => pasteMany(parts, pieces, label),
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
