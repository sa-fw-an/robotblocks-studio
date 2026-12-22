import type { BlockId, IconName, Position } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';

/** What a menu item may depend on: the editor, and the block or the world point the menu is for. */
export type MenuFor = {
  editor: BlockEditor;
  block: BlockId;
  world: Position;
  // Shows the palette bar, which may be hidden or, on a phone, a closed drawer.
  openPalettes: () => void;
};

/** One item the block menu or the workspace menu can show. */
export type MenuEntry = {
  words: string;
  icon: IconName;
  isShown: (menu: MenuFor) => boolean;
  act: (menu: MenuFor) => void;
};

/** For an item that shows in every menu. */
export function always(): boolean {
  return true;
}

/** Finds a block's definition by its full name, as the collapse steps ask for it. */
export function findBlockOf(editor: BlockEditor) {
  return (name: string) => editor.findLook(name)?.definition;
}
