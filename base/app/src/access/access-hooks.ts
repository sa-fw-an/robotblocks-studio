import { useCallback, useEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import type { BlockId } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import { useAccess } from './access-provider';
import type { AccessContextValue } from './access-provider';
import { listMouths } from './block-places';
import type { Focus } from './block-tree';
import { describeBlock, describeSlot } from './block-words';
import type { Moving, PaletteMoving } from './edit-rules';
import { fillWords } from '../window/language-files';
import { startMove } from './move-mode';
import { handleWorkspaceKey } from './workspace-keys';

type FocusableElement = HTMLElement | SVGElement;

/** Props a drawn part spreads on itself to take part in the roving focus. */
type FocusProps = {
  ref: (element: FocusableElement | null) => void;
  tabIndex: 0 | -1;
  onFocus: (event: FocusEvent) => void;
};

function isSameFocus(first: Focus | undefined, second: Focus): boolean {
  return first?.block === second.block && first.slot === second.slot;
}

// A block just added has no place until the message about it arrives. One inside a collapsed block isn't drawn, so it has none.
function canStandOn({ state }: AccessContextValue, block: BlockId): boolean {
  const project = state.source.read();
  return project === state.project ? state.places.has(block) : project.blocks[block] !== undefined;
}

// The one block or slot with tabIndex 0: the focus, or the first block when focus is gone.
function isTabStop(access: AccessContextValue, focus: Focus | undefined, target: Focus): boolean {
  const isFocusValid = focus !== undefined && canStandOn(access, focus.block);
  return isSameFocus(isFocusValid ? focus : access.firstFocus, target);
}

// Moves page focus to the part when the editor view focuses it, and the other way round.
function useRovingFocus(target: Focus): FocusProps {
  const access = useAccess();
  const { state, hasFocusInside } = access;
  const element = useRef<FocusableElement | null>(null);
  // A yes/no from the view store, so a focus move redraws only the two parts it changes.
  const isStop = useStore(state.view, (view) => isTabStop(access, view.focus, target));
  useEffect(() => {
    if (isStop && hasFocusInside.current) element.current?.focus();
  }, [isStop, hasFocusInside]);
  const ref = useCallback((found: FocusableElement | null) => {
    element.current = found;
  }, []);
  function onFocus(event: FocusEvent): void {
    // Nested parts hear their children's focus too; only the part itself counts.
    if (event.target !== event.currentTarget) return;
    if (!isSameFocus(state.view.getState().focus, target)) state.view.setState({ focus: target });
  }
  return { ref, tabIndex: isStop ? 0 : -1, onFocus };
}

/** Props for the workspace element that holds every stack: the tree, its name, and the key handler. */
export function useWorkspaceTree() {
  const { state, treeElement, hasFocusInside } = useAccess();
  const isEmpty = state.project.stacks.length === 0;
  useEffect(() => {
    if (isEmpty && hasFocusInside.current) treeElement.current?.focus();
  }, [isEmpty, hasFocusInside, treeElement]);
  const ref = useCallback(
    (found: HTMLElement | null) => {
      treeElement.current = found;
    },
    [treeElement],
  );
  return {
    ref,
    role: 'tree',
    'aria-label': state.findText(isEmpty ? 'access.emptyWorkspace' : 'access.workspace'),
    // An empty workspace is still one Tab stop; otherwise its blocks are.
    tabIndex: isEmpty ? 0 : -1,
    onKeyDown: (event: KeyboardEvent) => {
      handleWorkspaceKey(state, event);
    },
    onFocus: () => {
      hasFocusInside.current = true;
    },
    onBlur: (event: FocusEvent) => {
      const goingTo = event.relatedTarget;
      if (goingTo !== null && !event.currentTarget.contains(goingTo))
        hasFocusInside.current = false;
    },
  };
}

/** Props for the element around one stack: a named group in the tree. */
export function useStackGroup(top: BlockId) {
  const { state } = useAccess();
  const number = state.stackNumbers.get(top) ?? 0;
  return { role: 'group', 'aria-label': fillWords(state.findText('access.stack'), { number }) };
}

/** Props for one drawn block: a tree item with its label, place in the tree and roving focus. The block view adds `aria-selected`. */
export function useBlockKeyboard(id: BlockId) {
  const { state } = useAccess();
  const focusProps = useRovingFocus({ block: id });
  const place = state.places.get(id);
  const block = state.project.blocks[id];
  if (place === undefined || block === undefined) throw new Error(`Block ${id} is not in a stack`);
  const hasMouths = listMouths(block, state.lookUp(block.name)?.definition).length > 0;
  return {
    ...focusProps,
    role: 'treeitem',
    'aria-label': describeBlock(state.reading, id, place),
    'aria-level': place.level,
    'aria-posinset': place.row.indexOf(id) + 1,
    'aria-setsize': place.row.length,
    'aria-expanded': hasMouths ? block.collapsed !== true : undefined,
  };
}

/** Props for one drawn slot: a button read as "times: 4". Enter opens its picker. */
export function useSlotKeyboard(block: BlockId, slot: string) {
  const { state } = useAccess();
  const focusProps = useRovingFocus({ block, slot });
  return { ...focusProps, role: 'button', 'aria-label': describeSlot(state.reading, block, slot) };
}

/** What keyboard move mode is moving and the spot it would drop on now, for the drop preview. */
export function useKeyboardMove(): { moving: Moving; spot: Spot } | undefined {
  const { state } = useAccess();
  const move = useStore(state.moveStore, (store) => store.move);
  const spot = move?.spots[move.index];
  return move === undefined || spot === undefined ? undefined : { moving: move.moving, spot };
}

/** Gives a function the palette calls on Enter: it adds that block or template in move mode, at the focused spot. */
export function useStartAdding(): (moving: PaletteMoving) => void {
  const { state, treeElement, hasFocusInside } = useAccess();
  return (moving) => {
    hasFocusInside.current = true;
    treeElement.current?.focus();
    startMove(state, moving);
  };
}
