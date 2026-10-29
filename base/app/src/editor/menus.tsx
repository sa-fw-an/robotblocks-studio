import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, RefObject } from 'react';
import type { BlockId, Position } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { useFocusReturn } from '../focus-return';
import { useCloseOnPressOutside } from '../press-outside';
import { growOrigin, useContractOnClose } from '../popup-motion';
import { isRightToLeft } from '../reading-direction';
import { copyToClipboard, deleteBlocks, duplicateBlocks, pasteClipboard } from './block-actions';
import type { BlockEditor } from './block-editor';
import { fillWords } from '../window/language-files';
import { isSlotHidden } from './block-form';
import { placeMenu } from './menu-place';
import { goHome, screenToWorld } from './pan-zoom';
import { makeTidyStep } from './tidy-up';

type MenuItem = { words: string; act: () => void };

// What a menu item may depend on: the editor, and the block or the world point the menu is for.
type MenuFor = { editor: BlockEditor; block: BlockId; world: Position };
type MenuEntry = {
  words: string;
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

// The menu's Delete is the Delete key's: just this block, and the blocks below move up (08 §8).
function deleteJustThis({ editor, block }: MenuFor): void {
  deleteBlocks(editor, block, true);
}

// Opens the form that names the copy (08 §9).
function askMyBlockName({ editor, block }: MenuFor): void {
  editor.workspace.setState({ savingBlock: block });
}

// Items that don't apply are hidden, not greyed out, so the menu stays short (08 §10).
const BLOCK_MENU: readonly MenuEntry[] = [
  { words: 'editor.help', isShown: always, act: showHelp },
  { words: 'editor.duplicate', isShown: always, act: duplicateWithBelow },
  { words: 'editor.duplicateJustThis', isShown: hasBlockBelow, act: duplicateJustThis },
  { words: 'editor.copy', isShown: isRealBlock, act: copy },
  { words: 'editor.delete', isShown: always, act: deleteJustThis },
  { words: 'editor.myBlocks.saveTitle', isShown: isRealBlock, act: askMyBlockName },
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
  { words: 'editor.paste', isShown: hasClipboard, act: paste },
  { words: 'editor.tidyUp', isShown: always, act: tidyUp },
  { words: 'editor.home', isShown: always, act: home },
  { words: 'editor.undo', isShown: canUndo, act: undo },
  { words: 'editor.redo', isShown: canRedo, act: redo },
];

function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  const index = items.findIndex((item) => item === document.activeElement);
  const step = event.key === 'ArrowDown' ? 1 : -1;
  items[(index + step + items.length) % items.length]?.focus();
}

// Escape closes the menu only; it must not also stop the program (09 §7.1).
function pressMenuKey(event: KeyboardEvent<HTMLDivElement>, close: () => void): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') moveFocus(event);
}

// Measured before the first paint, so the menu never shows off screen, and it grows from the point it opened at.
function useMenuSpot(list: RefObject<HTMLDivElement | null>, at: Position): CSSProperties {
  const [spot, setSpot] = useState<CSSProperties>({ left: at.x, top: at.y });
  useLayoutEffect(() => {
    const menu = list.current;
    if (menu === null) return;
    const size = { width: menu.offsetWidth, height: menu.offsetHeight };
    const windowSize = { width: window.innerWidth, height: window.innerHeight };
    const place = placeMenu(at, size, windowSize, isRightToLeft(menu));
    setSpot({ ...place, transformOrigin: growOrigin(at, { ...place, ...size }) });
  }, [list, at]);
  return spot;
}

/** A normal list with arrow-key focus at a point on the page; Escape or a press outside closes it (08 §10, 09 §7). */
function Menu(props: { label: string; at: Position; items: MenuItem[]; close: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const spot = useMenuSpot(list, props.at);
  useContractOnClose(list);
  useFocusReturn();
  useEffect(() => {
    list.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, []);
  useCloseOnPressOutside(list, props.close);
  return (
    <div
      ref={list}
      role="menu"
      aria-label={props.label}
      className="rbs-menu"
      style={spot}
      onKeyDown={(event) => {
        pressMenuKey(event, props.close);
      }}
    >
      {props.items.map((item) => (
        <button
          key={item.words}
          type="button"
          role="menuitem"
          onClick={() => {
            props.close();
            item.act();
          }}
        >
          {item.words}
        </button>
      ))}
    </div>
  );
}

// Adding an optional slot opens its picker; a picked value shows it (08 §4.2).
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

// Each optional slot gets "Add name" while it is hidden, or "Remove name" while it shows (08 §4.2, §10).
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
        act: () => {
          act(editor, block, slot);
        },
      };
    });
}

/** The block menu or the workspace menu, whichever is open (08 §7, §10). */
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
      act: () => {
        entry.act(menuFor);
      },
    }));
  if (isBlock) items.push(...listOptionalSlotItems(editor, menu.block));
  const close = (): void => {
    editor.workspace.setState({ menu: undefined });
  };
  const label = editor.findText(isBlock ? 'editor.blockMenu' : 'editor.workspaceMenu');
  return <Menu label={label} at={menu.at} items={items} close={close} />;
}
