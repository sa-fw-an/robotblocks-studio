import type { BlockId, EditStep, Position, Project } from '@rbs/plugin-api';
import { copyBlocks, pasteFragment } from '@rbs/program';
import type { ProgramSetup } from '@rbs/program';

const ID_LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 6;

/** A short random block id. Ids only need to be unique inside one project, so callers skip taken ones (05 §3.1). */
export function makeBlockId(): BlockId {
  const numbers = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  return [...numbers].map((number) => ID_LETTERS[number % ID_LETTERS.length]).join('');
}

/** Copy and paste as the Program's fragment text, so ids, files and missing plugins are handled one way (05 §10). */
export type Fragments = {
  /** The block with everything below and inside it, as fragment text. */
  copy(project: Project, top: BlockId): string;
  /** The one edit step that adds fragment text as new stacks with new ids, the first at `at`; undefined if it isn't a fragment. */
  paste(text: string, at: Position, label: string): Promise<EditStep | undefined>;
};

/** What copy and paste need: the Program's setup, the project now, and the file hashes stored in this browser. */
export type FragmentParts = {
  setup: ProgramSetup;
  readProject: () => Project;
  storedAssetHashes: () => Promise<ReadonlySet<string>>;
};

/** Makes copy and paste for one workspace. The join makes it once. */
export function makeFragments(parts: FragmentParts): Fragments {
  return {
    copy: (project, top) => copyBlocks(project, [top], parts.setup),
    async paste(text, at, label) {
      const storedAssetHashes = await parts.storedAssetHashes();
      // Read after the wait, so the step fits the project as it is now.
      const target = parts.readProject();
      const pasteSetup = { label, at, makeId: makeBlockId, storedAssetHashes };
      return pasteFragment(text, target, parts.setup, pasteSetup)?.step;
    },
  };
}
