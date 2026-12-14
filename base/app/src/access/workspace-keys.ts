import type { KeyboardEvent } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { makeAccessState } from './access-state';
import type { AccessState, KeyboardMove } from './access-state';
import { findNextFocus } from './block-tree';
import type { Focus, FocusStep } from './block-tree';
import { describeSlot, nameBlock } from './block-words';
import { canCollapse, makeFoldStep } from '../editor/collapse-steps';
import { keyAsLeftToRight } from '../reading-direction';
import { fillWords } from '../window/language-files';
import { cancelMove, dropMove, startMove, stepMove } from './move-mode';

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

/** Keys are ignored while a text box, picker or search box has focus. */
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

// Cut takes the blocks below too, as copy does, so focus goes up or out, never down.
function cutBlocks(state: AccessState, focus: Focus): void {
  const name = nameBlock(state.reading, focus.block);
  const nextFocus =
    findNextFocus(state.tree, focus, 'up') ?? findNextFocus(state.tree, focus, 'outside');
  state.actions.cutBlocks(focus.block);
  state.view.setState({ focus: nextFocus });
  state.announcer.announce(fillWords(state.findText('access.cut'), { block: name }));
}

// With the keyboard, a duplicate goes straight into move mode. Its spots are found in the project with the copy.
async function duplicateIntoMove(state: AccessState, block: BlockId): Promise<void> {
  const copy = await state.actions.duplicateBlocks(block);
  if (copy === undefined) return;
  const withCopy = makeAccessState(state, state.source.read(), state.moveStore);
  startMove(withCopy, { kind: 'blocks', top: copy, justThis: false });
}

// U on a slot pulls its typed value out as a block beside the stack, then picks that up in move mode.
function pullOutValue(state: AccessState, block: BlockId, slot: string): void {
  const slotWords = describeSlot(state.reading, block, slot);
  const pulled = state.actions.pullOutValue(block, slot);
  if (pulled === undefined) {
    state.announcer.announce(fillWords(state.findText('access.cantPullOut'), { slot: slotWords }));
    return;
  }
  state.announcer.announce(fillWords(state.findText('access.pulledOut'), { slot: slotWords }));
  const withPulled = makeAccessState(state, state.source.read(), state.moveStore);
  startMove(withPulled, { kind: 'blocks', top: pulled, justThis: false });
}

// C collapses or expands the focused block, and says which, as the menu's Collapse / Expand do.
function toggleCollapsed(state: AccessState, block: BlockId): void {
  const project = state.source.read();
  const name = nameBlock(state.reading, block);
  const findBlock = (fullName: string) => state.lookUp(fullName)?.definition;
  if (!canCollapse(project, findBlock, block)) {
    state.announcer.announce(fillWords(state.findText('access.cantCollapse'), { block: name }));
    return;
  }
  const isCollapsing = project.blocks[block]?.collapsed !== true;
  state.source.apply(makeFoldStep(project, block, isCollapsing));
  const words = state.findText(isCollapsing ? 'access.collapsedNow' : 'access.expandedNow');
  state.announcer.announce(fillWords(words, { block: name }));
}

// Enter on a slot opens its picker. A slot holding a Value has no picker: Enter goes to the Value.
function enterSlot(state: AccessState, block: string, slot: string): void {
  const inside = findNextFocus(state.tree, { block, slot }, 'inside');
  if (inside !== undefined) {
    state.view.setState({ focus: inside });
    return;
  }
  const name = state.project.blocks[block]?.name ?? '';
  // A placeholder can be moved and deleted, but not edited.
  if (state.lookUp(name) === undefined) return;
  state.view.setState({ openPicker: { block, slot } });
}

type BlockKey =
  | 'enter'
  | 'moveJustThis'
  | 'delete'
  | 'run'
  | 'menu'
  | 'help'
  | 'cut'
  | 'duplicate'
  | 'pullOut'
  | 'collapse'
  | 'palettes';

// Keys pressed without Ctrl, Cmd or Alt. `?` is the app's help key.
const PLAIN_KEYS: Record<string, BlockKey> = {
  Enter: 'enter',
  Delete: 'delete',
  Backspace: 'delete',
  r: 'run',
  R: 'run',
  p: 'palettes',
  P: 'palettes',
  u: 'pullOut',
  U: 'pullOut',
  c: 'collapse',
  C: 'collapse',
  '?': 'help',
};

// Keys pressed with Ctrl or Cmd.
const COMMAND_KEYS: Record<string, BlockKey> = { x: 'cut', d: 'duplicate' };

function readBlockKey(event: KeyboardEvent): BlockKey | undefined {
  if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) return 'menu';
  if (event.altKey) return undefined;
  if (event.key === 'Enter' && event.shiftKey) return 'moveJustThis';
  if (event.ctrlKey || event.metaKey) return COMMAND_KEYS[event.key.toLowerCase()];
  return PLAIN_KEYS[event.key];
}

// What each key does to the focused block or slot. A slot can't be deleted, cut or duplicated on its own.
const BLOCK_KEY_ACTIONS: Record<
  Exclude<BlockKey, 'palettes'>,
  (state: AccessState, focus: Focus) => void
> = {
  enter: (state, focus) => {
    if (focus.slot === undefined)
      startMove(state, { kind: 'blocks', top: focus.block, justThis: false });
    else enterSlot(state, focus.block, focus.slot);
  },
  // On a slot, Shift Enter opens it, as Enter does.
  moveJustThis: (state, focus) => {
    if (focus.slot === undefined)
      startMove(state, { kind: 'blocks', top: focus.block, justThis: true });
    else enterSlot(state, focus.block, focus.slot);
  },
  delete: (state, focus) => {
    if (focus.slot === undefined) deleteBlock(state, focus);
  },
  cut: (state, focus) => {
    if (focus.slot === undefined) cutBlocks(state, focus);
  },
  duplicate: (state, focus) => {
    if (focus.slot === undefined) void duplicateIntoMove(state, focus.block);
  },
  pullOut: (state, focus) => {
    if (focus.slot !== undefined) pullOutValue(state, focus.block, focus.slot);
  },
  collapse: (state, focus) => {
    toggleCollapsed(state, focus.block);
  },
  run: (state, focus) => {
    state.actions.runStack(state.places.get(focus.block)?.stackTop ?? focus.block);
  },
  menu: (state, focus) => {
    state.actions.openBlockMenu(focus.block);
  },
  help: (state, focus) => {
    state.actions.showHelp(focus.block);
  },
};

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
  // Alt + arrows pans the view, which is the drawing's job.
  const step = event.altKey ? undefined : readFocusStep(event);
  if (step !== undefined) {
    const nextFocus = findNextFocus(state.tree, focus, step);
    if (nextFocus !== undefined) state.view.setState({ focus: nextFocus });
    return true;
  }
  if (key !== undefined) BLOCK_KEY_ACTIONS[key](state, focus);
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
      // Escape here only cancels the move, so it must not reach the app's Stop key.
      event.stopPropagation();
      cancelMove(state);
      return true;
    default:
      return false;
  }
}

/** Handles one key pressed anywhere in the workspace: move mode first, then navigate mode. */
export function handleWorkspaceKey(state: AccessState, event: KeyboardEvent): void {
  if (isTyping(event.target) || state.view.getState().openPicker !== undefined) return;
  const move = state.moveStore.getState().move;
  const isOurs = move === undefined ? doNavigateKey(state, event) : doMoveKey(state, event, move);
  if (isOurs) event.preventDefault();
}
