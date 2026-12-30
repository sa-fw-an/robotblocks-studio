import type { BlockId, Change, IconName, Position } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { useAccess } from '../access/access-provider';
import { Menu } from '../menu';
import type { MenuItem } from '../menu';
import {
  chooseBlocks,
  copyToClipboard,
  deleteBlocks,
  duplicateBlocks,
  makeTakeOutStep,
  takeOutJustThis,
} from './block-actions';
import type { BlockEditor } from './block-editor';
import { pluggedBlockId, pluginIcon } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { isSlotHidden } from './block-form';
import { canCollapse, makeFoldStep } from './collapse-steps';
import { always, findBlockOf } from './menu-entry';
import type { MenuEntry, MenuFor } from './menu-entry';
import { screenToWorld } from './pan-zoom';
import { findPlaces, findStackTop } from './project-places';
import { selectedWords } from './announce-selection';
import { listSelectedBlocks } from './selection';
import { actOnSelection } from './selection-keys';
import type { SelectionAction } from './selection-keys';
import { listWorkspaceMenu } from './workspace-menu';

function isRealBlock({ editor, block }: MenuFor): boolean {
  const saved = editor.source.read().blocks[block];
  return saved !== undefined && editor.findLook(saved.name) !== undefined;
}

function hasBlockBelow(menu: MenuFor): boolean {
  return isRealBlock(menu) && menu.editor.source.read().blocks[menu.block]?.next !== undefined;
}

function showHelp({ editor, block }: MenuFor): void {
  editor.workspace.setState({ helpBlock: block });
}

async function duplicateAndChoose({ editor, block }: MenuFor, justThis: boolean): Promise<void> {
  const copy = await duplicateBlocks(editor, block, justThis);
  if (copy !== undefined) chooseBlocks(editor, [copy]);
}

function duplicateWithBelow(menu: MenuFor): void {
  void duplicateAndChoose(menu, false);
}

function duplicateJustThis(menu: MenuFor): void {
  void duplicateAndChoose(menu, true);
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

// Known without running anything: a value has no moment of its own, and Play starts only Start stacks.
// A block here that Play still never gets to is found when the item is pressed.
function canPlayFrom({ editor, block }: MenuFor): boolean {
  const project = editor.source.read();
  const definitionOf = (id: BlockId) => editor.findLook(project.blocks[id]?.name ?? '')?.definition;
  const shape = definitionOf(block)?.shape;
  if (shape === undefined || shape === 'start' || shape === 'value' || shape === 'yes-no') {
    return false;
  }
  const top = definitionOf(findStackTop(findPlaces(project), block));
  return top?.shape === 'start' && top.trigger !== 'tool';
}

function playFromHere({ editor, block }: MenuFor): void {
  editor.playFrom(block, false);
}

function loopThisPart({ editor, block }: MenuFor): void {
  editor.playFrom(block, true);
}

// Opens the form that names the copy.
function askMyBlockName({ editor, block }: MenuFor): void {
  editor.workspace.setState({ savingBlock: block });
}

// Items that don't apply are hidden, not greyed out, so the menu stays short.
const BLOCK_MENU: readonly MenuEntry[] = [
  { words: 'editor.help', icon: 'help', isShown: always, act: showHelp },
  { words: 'editor.playFromHere', icon: 'play', isShown: canPlayFrom, act: playFromHere },
  { words: 'editor.loopThisPart', icon: 'loop', isShown: canPlayFrom, act: loopThisPart },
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

// Adding an optional slot opens its picker; a picked value shows it.
function addOptionalSlot(editor: BlockEditor, block: BlockId, slot: string): void {
  editor.view.setState({ openPicker: { block, slot }, focus: { block } });
}

type SlotChange = Extract<Change, { kind: 'setSlot' }>;

// A block plugged into the slot first goes to a stack beside, which leaves the slot empty.
function withPluggedTakenOut(editor: BlockEditor, change: SlotChange): Change[] {
  const plugged = pluggedBlockId(change.before);
  const takenOut = plugged === undefined ? undefined : makeTakeOutStep(editor, plugged);
  if (takenOut === undefined) return [change];
  return [...takenOut.changes, { ...change, before: null }];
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
    changes: withPluggedTakenOut(editor, { kind: 'setSlot', id: block, slot, before, after }),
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

// A selected block's menu acts on every selected block, and its words say so.
const SELECTION_MENU: readonly { action: SelectionAction; words: string; icon: IconName }[] = [
  { action: 'duplicate', words: 'editor.selection.duplicate', icon: 'duplicate' },
  { action: 'copy', words: 'editor.selection.copy', icon: 'copy' },
  { action: 'delete', words: 'editor.selection.delete', icon: 'trash' },
  { action: 'clear', words: 'editor.selection.clear', icon: 'close' },
];

function SelectionMenu(props: { editor: BlockEditor; at: Position; count: number }) {
  const { editor, at, count } = props;
  const { announcer } = useAccess().state;
  const items = SELECTION_MENU.map(({ action, words, icon }) => ({
    words: editor.findText(words),
    icon,
    act: () => {
      actOnSelection(editor, announcer, action);
    },
  }));
  return (
    <Menu
      label={selectedWords(editor.findText, count)}
      at={at}
      items={items}
      close={() => {
        editor.workspace.setState({ menu: undefined });
      }}
    />
  );
}

/** The block menu, the selection's menu or the workspace menu, whichever is open. */
export function OpenMenu(props: { editor: BlockEditor }) {
  const { editor } = props;
  const menu = useStore(editor.workspace, (state) => state.menu);
  if (menu === undefined) return null;
  const isBlock = menu.kind === 'block';
  const selected = listSelectedBlocks(editor.source.read(), editor.view.getState().selection);
  if (isBlock && selected.size > 1 && selected.has(menu.block)) {
    return <SelectionMenu editor={editor} at={menu.at} count={selected.size} />;
  }
  const menuFor: MenuFor = {
    editor,
    block: isBlock ? menu.block : '',
    world: isBlock ? screenToWorld(editor, menu.at) : menu.world,
  };
  const items = (isBlock ? BLOCK_MENU : listWorkspaceMenu(editor))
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
