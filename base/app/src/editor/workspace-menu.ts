import { flushSync } from 'react-dom';
import { pasteClipboard } from './block-actions';
import type { BlockEditor } from './block-editor';
import { makeCollapseAllStep, makeExpandAllStep } from './collapse-steps';
import { hideOrShowBlocks } from './hide-blocks';
import { always, findBlockOf } from './menu-entry';
import type { MenuEntry, MenuFor } from './menu-entry';
import { showAllBlocks } from './pan-zoom';
import { makeTidyStep } from './tidy-up';
import { focusSearch } from './view-keys';

function hasClipboard({ editor }: MenuFor): boolean {
  return editor.workspace.getState().clipboard !== undefined;
}

function paste({ editor, world }: MenuFor): void {
  void pasteClipboard(editor, world);
}

function hasStacks({ editor }: MenuFor): boolean {
  return editor.source.read().stacks.length > 0;
}

function startSelecting({ editor }: MenuFor): void {
  editor.workspace.setState({ isSelecting: true });
}

// The palettes are drawn at once, so their search box is there to take the focus.
function searchBlocks({ editor, openPalettes }: MenuFor): void {
  flushSync(openPalettes);
  focusSearch(editor);
}

// The stacks move to the start of the workspace, which may be out of view, so the view goes with them.
function tidyUp({ editor }: MenuFor): void {
  const project = editor.source.read();
  editor.source.apply(makeTidyStep(project, editor.layoutsFor(project)));
  showAllBlocks(editor);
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

function hideOrShow({ editor }: MenuFor): void {
  hideOrShowBlocks(editor);
}

// Show all blocks, Undo and Redo are left out, to keep the menu short: their buttons always show.
const SHOWING_MENU: readonly MenuEntry[] = [
  { words: 'editor.paste', icon: 'paste', isShown: hasClipboard, act: paste },
  { words: 'editor.select', icon: 'select', isShown: hasStacks, act: startSelecting },
  { words: 'editor.search', icon: 'search', isShown: always, act: searchBlocks },
  { words: 'editor.tidyUp', icon: 'tidy', isShown: hasStacks, act: tidyUp },
  { words: 'editor.collapseAll', icon: 'rollUp', isShown: canCollapseAll, act: collapseAll },
  { words: 'editor.expandAll', icon: 'rollDown', isShown: canExpandAll, act: expandAll },
  { words: 'editor.hideBlocks', icon: 'eyeOff', isShown: hasStacks, act: hideOrShow },
];

const HIDING_MENU: readonly MenuEntry[] = [
  { words: 'editor.showBlocks', icon: 'eye', isShown: always, act: hideOrShow },
];

/** The workspace menu's items. While the blocks are hidden it only brings them back, as its other items work on blocks. */
export function listWorkspaceMenu(editor: BlockEditor): readonly MenuEntry[] {
  return editor.workspace.getState().isHidingBlocks ? HIDING_MENU : SHOWING_MENU;
}
