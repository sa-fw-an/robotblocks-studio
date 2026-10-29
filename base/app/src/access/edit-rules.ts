import type { BlockId, EditStep, Project } from '@rbs/plugin-api';
import type { Spot } from '../spots';

/** What move mode carries: a block in the project with every block below it, a new block from a palette, or a palette's template (08 §13.3, 04 §11.2). */
export type Moving =
  | { kind: 'blocks'; top: BlockId }
  | { kind: 'new'; fullName: string }
  | { kind: 'template'; fullName: string };

/** What the palette hands move mode: a new block or a template, by full name. */
export type PaletteMoving = Exclude<Moving, { kind: 'blocks' }>;

/** The editor's connection rules, which the keyboard uses but doesn't own. The join fills these with the editor's functions. */
export type EditRules = {
  /** Every spot the moving blocks may drop on, in reading order, with "new stack here" among them (08 §13.3). */
  findSpots(project: Project, moving: Moving): Spot[];
  /** The one edit step that drops the moving blocks on a spot, or undefined when they would stay where they are (08 §6.4). */
  makeMoveStep(project: Project, moving: Moving, spot: Spot): EditStep | undefined;
};

/** Editor actions a key starts but the keyboard layer doesn't do itself (08 §13.3). */
export type EditorActions = {
  runStack(top: BlockId): void;
  /** Deletes a block with its mouths and slots as one edit step, into the trash; the blocks below move up (08 §8, §9). */
  deleteBlock(block: BlockId): void;
  openBlockMenu(block: BlockId): void;
  focusPalettes(): void;
  /** Opens a block's help from its plugin's text (09 §11.1). */
  showHelp(block: BlockId): void;
  /** Copies a block and the blocks below it to the clipboard, then deletes them as one edit step (08 §8). */
  cutBlocks(block: BlockId): void;
  /** Copies a block and the blocks below it as a new stack beside it. Gives back the copy's top block (08 §8). */
  duplicateBlocks(block: BlockId): Promise<BlockId | undefined>;
  /** Pulls a slot's typed value out as a loose value block beside its stack, as one edit step. Gives back the new block (08 §13.3). */
  pullOutValue(block: BlockId, slot: string): BlockId | undefined;
};
