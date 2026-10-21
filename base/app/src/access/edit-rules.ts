import type { BlockId, EditStep, Project } from '@rbs/plugin-api';
import type { Spot } from '../spots';

/** What move mode carries: a block in the project with every block below it, or a new block from a palette (08 §13.3). */
export type Moving = { kind: 'blocks'; top: BlockId } | { kind: 'new'; fullName: string };

/** The editor's connection rules, which the keyboard uses but doesn't own. The join fills these with the editor's functions. */
export type EditRules = {
  /** Every spot the moving blocks may drop on, in reading order, with "new stack here" among them (08 §13.3). */
  findSpots(project: Project, moving: Moving): Spot[];
  /** The one edit step that drops the moving blocks on a spot, or undefined when they would stay where they are (08 §6.4). */
  makeMoveStep(project: Project, moving: Moving, spot: Spot): EditStep | undefined;
  /** The one edit step that deletes a block with its mouths and slots; the blocks below move up (08 §8). */
  makeDeleteStep(project: Project, block: BlockId): EditStep;
};

/** Editor actions a key starts but the keyboard layer doesn't do itself (08 §13.3). */
export type EditorActions = {
  runStack(top: BlockId): void;
  openBlockMenu(block: BlockId): void;
  focusPalettes(): void;
};
