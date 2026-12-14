import type { BlockId, EditStep, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';

/** A block a tool is about to write, with the blocks in its mouths, before it has an id. */
export type NewBlock = {
  name: string;
  slots?: Record<string, ProjectSlotValue>;
  inside?: Record<string, NewBlock[]>;
  // A Value block plugged into a slot, by slot name, like `times` in a `hertz` block's `hz`.
  plugged?: Record<string, NewBlock>;
};

/** A block of the project, with its id. */
export type FoundBlock = { id: BlockId; block: ProjectBlock };

/** The `tools` service: what every tool plugin needs to read its tool block and write blocks. */
export type ToolsService = {
  /** Every block in a tool block's mouth, top to bottom, the blocks inside them too, for reading a tool's setup. */
  listSetup(project: Project, toolBlock: BlockId | undefined): FoundBlock[];
  /** One edit step that adds these blocks as a new stack beside the others, so one undo takes it all back. */
  addStackStep(project: Project, blocks: readonly NewBlock[], label: string): EditStep;
  /** One edit step that adds each list of blocks as a new stack, side by side, so one undo takes them all back. */
  addStacksStep(
    project: Project,
    stacks: readonly (readonly NewBlock[])[],
    label: string,
  ): EditStep;
  /** One edit step that adds an action holding these blocks, named the word, or the word and the first free number, like `stair1`. */
  addActionStep(
    project: Project,
    word: string,
    blocks: readonly NewBlock[],
    label: string,
  ): EditStep;
};
