import type {
  BlockId,
  EditStep,
  NewBlock,
  PlainValue,
  Project,
  ProjectBlock,
} from '@rbs/plugin-api';

/** A block of the project, with its id. */
export type FoundBlock = { id: BlockId; block: ProjectBlock };

/** Blocks a tool writes once more: `made` holds the ids of the ones it wrote last time, top to bottom. */
export type WriteAgain = {
  blocks: readonly NewBlock[];
  made: readonly BlockId[];
  label: string;
  toolBlock: BlockId | undefined;
};

/** The edit step that writes them, and the new blocks' ids, for the tool to keep with its work. */
export type WrittenBlocks = { step: EditStep; made: BlockId[] };

/** The `tools` service: what every tool plugin needs to read its tool block and write blocks. */
export type ToolsService = {
  /** Every block in a tool block's mouth, top to bottom, the blocks inside them too, for reading a tool's setup. */
  listSetup(project: Project, toolBlock: BlockId | undefined): FoundBlock[];
  /** One edit step that adds these blocks as a new stack, beside the tool block when given, so one undo takes it all back. */
  addStackStep(
    project: Project,
    blocks: readonly NewBlock[],
    label: string,
    toolBlock?: BlockId,
  ): EditStep;
  /** One edit step that writes the blocks over the ones the tool made before, in their place, so a second Make blocks changes them instead of adding more. When those are gone it adds a new stack. */
  writeAgainStep(project: Project, write: WriteAgain): WrittenBlocks;
  /** The ids a tool kept of blocks it wrote, while they all still stand one under another; else none. */
  stillMade(project: Project, kept: PlainValue | undefined): BlockId[];
  /** The blocks a tool should write over: the ones it made, while they are there, else the program's only block with one of these names. None when there are several to choose from. Blocks that only set up a tool don't count. */
  blocksToUpdate(
    project: Project,
    kept: PlainValue | undefined,
    names: readonly string[],
  ): BlockId[];
  /** One edit step that adds each list of blocks as a new stack, side by side, so one undo takes them all back. */
  addStacksStep(
    project: Project,
    stacks: readonly (readonly NewBlock[])[],
    label: string,
    toolBlock?: BlockId,
  ): EditStep;
  /** One edit step that adds an action holding these blocks, named the word, or the word and the first free number, like `stair1`. */
  addActionStep(
    project: Project,
    action: { word: string; blocks: readonly NewBlock[] },
    label: string,
    toolBlock?: BlockId,
  ): EditStep;
};
