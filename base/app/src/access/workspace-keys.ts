import type { KeyboardEvent } from 'react';
import type { AccessState, KeyboardMove } from './access-state';
import { findNextFocus } from './block-tree';
import type { Focus, FocusStep } from './block-tree';
import { nameBlock } from './block-words';
import { keyAsLeftToRight } from '../reading-direction';
import { fillWords } from '../window/language-files';
import { cancelMove, dropMove, startMove, stepMove } from './move-mode';

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

/** Keys are ignored while a text box, picker or search box has focus (08 §13.3). */
export function isTyping(target: EventTarget): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return TYPING_TAGS.includes(target.tagName) || target.isContentEditable;
}

function readFocusStep(event: KeyboardEvent): FocusStep | undefined {
  const isStackKey = event.ctrlKey || event.metaKey;
  switch (keyAsLeftToRight(event)) {
    case 'ArrowDown':
      return isStackKey ? 'nextStack' : 'down';
    case 'ArrowUp':
      return isStackKey ? 'previousStack' : 'up';
    case 'ArrowRight':
      return 'inside';
    case 'ArrowLeft':
      return 'outside';
    case 'Home':
      return 'stackStart';
    case 'End':
      return 'stackEnd';
    default:
      return undefined;
  }
}

function deleteBlock(state: AccessState, focus: Focus): void {
  const name = nameBlock(state.reading, focus.block);
  const nextFocus =
    findNextFocus(state.tree, focus, 'down') ??
    findNextFocus(state.tree, focus, 'up') ??
    findNextFocus(state.tree, focus, 'outside');
  state.actions.deleteBlock(focus.block);
  state.view.setState({ focus: nextFocus });
  state.announcer.announce(fillWords(state.findText('access.deleted'), { block: name }));
}

// Enter on a slot opens its picker. A slot holding a Value has no picker: Enter goes to the Value (08 §11.3).
function enterSlot(state: AccessState, block: string, slot: string): void {
  const inside = findNextFocus(state.tree, { block, slot }, 'inside');
  if (inside !== undefined) {
    state.view.setState({ focus: inside });
    return;
  }
  const name = state.project.blocks[block]?.name ?? '';
  // A placeholder can be moved and deleted, but not edited (08 §4.4).
  if (state.lookUp(name) === undefined) return;
  state.view.setState({ openPicker: { block, slot } });
}

type BlockKey = 'enter' | 'delete' | 'run' | 'menu' | 'palettes';

// Keys pressed without Ctrl, Cmd or Alt (08 §13.3).
const PLAIN_KEYS: Record<string, BlockKey> = {
  Enter: 'enter',
  Delete: 'delete',
  Backspace: 'delete',
  r: 'run',
  R: 'run',
  p: 'palettes',
  P: 'palettes',
};

function readBlockKey(event: KeyboardEvent): BlockKey | undefined {
  if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) return 'menu';
  if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
  return PLAIN_KEYS[event.key];
}

function doBlockKey(state: AccessState, key: Exclude<BlockKey, 'palettes'>, focus: Focus): void {
  switch (key) {
    case 'enter':
      if (focus.slot === undefined) startMove(state, { kind: 'blocks', top: focus.block });
      else enterSlot(state, focus.block, focus.slot);
      return;
    case 'delete':
      if (focus.slot === undefined) deleteBlock(state, focus);
      return;
    case 'run':
      state.actions.runStack(state.places.get(focus.block)?.stackTop ?? focus.block);
      return;
    case 'menu':
      state.actions.openBlockMenu(focus.block);
  }
}

// Gives back true when the key was one of ours.
function doNavigateKey(state: AccessState, event: KeyboardEvent): boolean {
  const key = readBlockKey(event);
  // P works even in an empty workspace, where nothing has focus yet.
  if (key === 'palettes') {
    state.actions.focusPalettes();
    return true;
  }
  const focus = state.view.getState().focus;
  if (focus === undefined || !state.places.has(focus.block)) return false;
  // Alt + arrows pans the view, which is the drawing's job (08 §13.3).
  const step = event.altKey ? undefined : readFocusStep(event);
  if (step !== undefined) {
    const nextFocus = findNextFocus(state.tree, focus, step);
    if (nextFocus !== undefined) state.view.setState({ focus: nextFocus });
    return true;
  }
  if (key !== undefined) doBlockKey(state, key, focus);
  return key !== undefined;
}

// Gives back true when the key was one of ours. Tab is not, so move mode is no keyboard trap.
function doMoveKey(state: AccessState, event: KeyboardEvent, move: KeyboardMove): boolean {
  switch (keyAsLeftToRight(event)) {
    case 'ArrowDown':
    case 'ArrowRight':
      stepMove(state, move, 1);
      return true;
    case 'ArrowUp':
    case 'ArrowLeft':
      stepMove(state, move, -1);
      return true;
    case 'Enter':
      dropMove(state, move);
      return true;
    case 'Escape':
      // Escape here only cancels the move, so it must not reach the app's Stop key (09 §7.1).
      event.stopPropagation();
      cancelMove(state);
      return true;
    default:
      return false;
  }
}

/** Handles one key pressed anywhere in the workspace: move mode first, then navigate mode (08 §13.3). */
export function handleWorkspaceKey(state: AccessState, event: KeyboardEvent): void {
  if (isTyping(event.target) || state.view.getState().openPicker !== undefined) return;
  const move = state.moveStore.getState().move;
  const isOurs = move === undefined ? doNavigateKey(state, event) : doMoveKey(state, event, move);
  if (isOurs) event.preventDefault();
}
