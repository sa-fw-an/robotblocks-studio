import type { EditStep } from './edit-steps';
import type { BlockId, Project } from './project';

/** An item a plugin adds to the menu of one kind of block, like a choice that can be ticked on or off. */
export type BlockMenuItemDefinition = {
  name: string;
  // The full name of the block whose menu shows the item, like `logic.start`.
  block: string;
  // A full text key, like `myplugin.menu.hide`.
  label: string;
  // The name of one of the base's icons. An unknown name shows the plain plugin icon.
  icon?: string;
  /** Whether the item shows a tick for this block. Left out, the item never shows one. */
  isTicked?(project: Project, block: BlockId): boolean;
  /** The edit step that choosing the item makes. The app applies it, so it can be undone. */
  act(project: Project, block: BlockId): EditStep;
};
