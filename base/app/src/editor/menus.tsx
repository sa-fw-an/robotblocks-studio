import type { BlockId, Position } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { Menu } from '../menu';
import type { MenuItem } from '../menu';
import {
  copyToClipboard,
  deleteBlocks,
  duplicateBlocks,
  pasteClipboard,
  takeOutJustThis,
} from './block-actions';
import type { BlockEditor } from './block-editor';
import { pluginIcon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { isSlotHidden } from './block-form';
import {
  canCollapse,
  makeCollapseAllStep,
  makeExpandAllStep,
  makeFoldStep,
} from './collapse-steps';
import { goHome, screenToWorld } from './pan-zoom';
import { makeTidyStep } from './tidy-up';

// What a menu item may depend on: the editor, and the block or the world point the menu is for.
type MenuFor = { editor: BlockEditor; block: BlockId; world: Position };
type MenuEntry = {
  words: string;
  icon: IconName;
  isShown: (menu: MenuFor) => boolean;
  act: (menu: MenuFor) => void;
};

function isRealBlock({ editor, block }: MenuFor): boolean {
  const saved = editor.source.read().blocks[block];
  return saved !== undefined && editor.findLook(saved.name) !== undefined;
}

function hasBlockBelow(menu: MenuFor): boolean {
  return isRealBlock(menu) && menu.editor.source.read().blocks[menu.block]?.next !== undefined;
}

function always(): boolean {
  return true;
}

function showHelp({ editor, block }: MenuFor): void {
  editor.workspace.setState({ helpBlock: block });
}

function duplicateWithBelow({ editor, block }: MenuFor): void {
  void duplicateBlocks(editor, block, false);
}

function duplicateJustThis({ editor, block }: MenuFor): void {
  void duplicateBlocks(editor, block, true);
}

function copy({ editor, block }: MenuFor): void {
  void copyToClipboard(editor, block);
}

// The menu's Delete is the Delete key's: just this block, and the blocks below move up.
function deleteJustThis({ editor, block }: MenuFor): void {
  deleteBlocks(editor, block, true);
}

function takeOut({ editor, block }: MenuFor): void {
  takeOutJustThis(editor, block);
}

function findBlockOf(editor: BlockEditor) {
  return (name: string) => editor.findLook(name)?.definition;
}

function isCollapsedBlock({ editor, block }: MenuFor): boolean {
  return editor.source.read().blocks[block]?.collapsed === true;
}

function canCollapseBlock({ editor, block }: MenuFor): boolean {
  const project = editor.source.read();
  return (
    project.blocks[block]?.collapsed !== true && canCollapse(project, findBlockOf(editor), block)
  );
}

function collapseBlock({ editor, block }: MenuFor): void {
  editor.source.apply(makeFoldStep(editor.source.read(), block, true));
}

function expandBlock({ editor, block }: MenuFor): void {
  editor.source.apply(makeFoldStep(editor.source.read(), block, false));
}

// Opens the form that names the copy.
function askMyBlockName({ editor, block }: MenuFor): void {
  editor.workspace.setState({ savingBlock: block });
}

// Items that don't apply are hidden, not greyed out, so the menu stays short.
const BLOCK_MENU: readonly MenuEntry[] = [
  { words: 'editor.help', icon: 'help', isShown: always, act: showHelp },
  { words: 'editor.duplicate', icon: 'duplicate', isShown: always, act: duplicateWithBelow },
  {
    words: 'editor.duplicateJustThis',
    icon: 'duplicate',
    isShown: hasBlockBelow,
    act: duplicateJustThis,
  },
  { words: 'editor.takeOutJustThis', icon: 'popOut', isShown: hasBlockBelow, act: takeOut },
  { words: 'editor.copy', icon: 'copy', isShown: isRealBlock, act: copy },
  { words: 'editor.delete', icon: 'trash', isShown: always, act: deleteJustThis },
  { words: 'editor.collapse', icon: 'rollUp', isShown: canCollapseBlock, act: collapseBlock },
  { words: 'editor.expand', icon: 'rollDown', isShown: isCollapsedBlock, act: expandBlock },
  {
    words: 'editor.myBlocks.saveTitle',
    icon: 'bookmark',
    isShown: isRealBlock,
    act: askMyBlockName,
  },
];

function hasClipboard({ editor }: MenuFor): boolean {
  return editor.workspace.getState().clipboard !== undefined;
}

function paste({ editor, world }: MenuFor): void {
  void pasteClipboard(editor, world);
}

function tidyUp({ editor }: MenuFor): void {
  const project = editor.source.read();
  editor.source.apply(makeTidyStep(project, editor.layoutsFor(project)));
}

function home({ editor }: MenuFor): void {
  goHome(editor);
}

// Hidden when there is nothing to collapse or expand, as other items that don't apply are.
function canCollapseAll({ editor }: MenuFor): boolean {
  return makeCollapseAllStep(editor.source.read(), findBlockOf(editor)).changes.length > 0;
}

function collapseAll({ editor }: MenuFor): void {
  editor.source.apply(makeCollapseAllStep(editor.source.read(), findBlockOf(editor)));
}

function canExpandAll({ editor }: MenuFor): boolean {
  return makeExpandAllStep(editor.source.read()).changes.length > 0;
}

function expandAll({ editor }: MenuFor): void {
  editor.source.apply(makeExpandAllStep(editor.source.read()));
}

function canUndo({ editor }: MenuFor): boolean {
  return editor.source.canUndo();
}

function undo({ editor }: MenuFor): void {
  editor.source.undo();
}

function canRedo({ editor }: MenuFor): boolean {
  return editor.source.canRedo();
}

function redo({ editor }: MenuFor): void {
  editor.source.redo();
}

const WORKSPACE_MENU: readonly MenuEntry[] = [
  { words: 'editor.paste', icon: 'paste', isShown: hasClipboard, act: paste },
  { words: 'editor.tidyUp', icon: 'tidy', isShown: always, act: tidyUp },
  { words: 'editor.home', icon: 'home', isShown: always, act: home },
  { words: 'editor.collapseAll', icon: 'rollUp', isShown: canCollapseAll, act: collapseAll },
  { words: 'editor.expandAll', icon: 'rollDown', isShown: canExpandAll, act: expandAll },
  { words: 'editor.undo', icon: 'undo', isShown: canUndo, act: undo },
  { words: 'editor.redo', icon: 'redo', isShown: canRedo, act: redo },
];

// Adding an optional slot opens its picker; a picked value shows it.
function addOptionalSlot(editor: BlockEditor, block: BlockId, slot: string): void {
  editor.view.setState({ openPicker: { block, slot }, focus: { block } });
}

// Removing it puts back its default, which hides it, as one edit step.
function removeOptionalSlot(editor: BlockEditor, block: BlockId, slot: string): void {
  const saved = editor.source.read().blocks[block];
  const definition = saved === undefined ? undefined : editor.findLook(saved.name)?.definition;
  const after = definition?.slots?.[slot]?.default;
  const before = saved?.slots?.[slot];
  if (after === undefined || before === undefined) return;
  editor.source.apply({
    label: 'editor.steps.setSlot',
    source: 'user',
    changes: [{ kind: 'setSlot', id: block, slot, before, after }],
    focus: [block],
  });
}

// Each optional slot gets "Add name" while it is hidden, or "Remove name" while it shows.
function listOptionalSlotItems(editor: BlockEditor, block: BlockId): MenuItem[] {
  const saved = editor.source.read().blocks[block];
  const look = saved === undefined ? undefined : editor.findLook(saved.name);
  if (saved === undefined || look === undefined) return [];
  return Object.entries(look.definition.slots ?? {})
    .filter(([, definition]) => definition.optional === true)
    .map(([slot, definition]) => {
      const isHidden = isSlotHidden(definition, saved.slots?.[slot]);
      const words = editor.findText(isHidden ? 'editor.addSlot' : 'editor.removeSlot');
      const act = isHidden ? addOptionalSlot : removeOptionalSlot;
      return {
        words: fillWords(words, { slot: look.text.slots[slot] ?? slot }),
        icon: isHidden ? 'plus' : 'minus',
        act: () => {
          act(editor, block, slot);
        },
      };
    });
}

// The items plugins add to this kind of block's menu. Each makes one edit step, applied here so it can be undone.
function listPluginItems(editor: BlockEditor, block: BlockId): MenuItem[] {
  const project = editor.source.read();
  const name = project.blocks[block]?.name;
  return [...editor.registry.blockMenuItems.values()]
    .filter((item) => item.block === name)
    .map((item) => ({
      words: editor.findText(item.label),
      icon: pluginIcon(item.icon),
      isTicked: item.isTicked?.(project, block),
      act: () => {
        editor.source.apply(item.act(editor.source.read(), block));
      },
    }));
}

/** The block menu or the workspace menu, whichever is open. */
export function OpenMenu(props: { editor: BlockEditor }) {
  const { editor } = props;
  const menu = useStore(editor.workspace, (state) => state.menu);
  if (menu === undefined) return null;
  const isBlock = menu.kind === 'block';
  const menuFor: MenuFor = {
    editor,
    block: isBlock ? menu.block : '',
    world: isBlock ? screenToWorld(editor, menu.at) : menu.world,
  };
  const items = (isBlock ? BLOCK_MENU : WORKSPACE_MENU)
    .filter((entry) => entry.isShown(menuFor))
    .map((entry) => ({
      words: editor.findText(entry.words),
      icon: entry.icon,
      act: () => {
        entry.act(menuFor);
      },
    }));
  if (isBlock) {
    items.push(...listOptionalSlotItems(editor, menu.block));
    items.push(...listPluginItems(editor, menu.block));
  }
  const close = (): void => {
    editor.workspace.setState({ menu: undefined });
  };
  const label = editor.findText(isBlock ? 'editor.blockMenu' : 'editor.workspaceMenu');
  return <Menu label={label} at={menu.at} items={items} close={close} />;
}
