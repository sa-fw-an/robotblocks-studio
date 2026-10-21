import { useCallback, useEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import type { BlockId } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import { useAccess } from './access-provider';
import { listMouths, sortStacks } from './block-places';
import type { Focus } from './block-tree';
import { describeBlock, describeSlot } from './block-words';
import type { Moving } from './edit-rules';
import { fillWords } from '../window/language-files';
import { startMove } from './move-mode';
import { handleWorkspaceKey } from './workspace-keys';

type FocusableElement = HTMLElement | SVGElement;

/** Props a drawn part spreads on itself to take part in the roving focus (08 §13.3). */
type FocusProps = {
  ref: (element: FocusableElement | null) => void;
  tabIndex: 0 | -1;
  onFocus: (event: FocusEvent) => void;
};

// Moves page focus to the part when the editor view focuses it, and the other way round.
function useRovingFocus(target: Focus): FocusProps {
  const { state, tabStop, hasFocusInside } = useAccess();
  const element = useRef<FocusableElement | null>(null);
  const isTabStop = tabStop?.block === target.block && tabStop.slot === target.slot;
  useEffect(() => {
    if (isTabStop && hasFocusInside.current) element.current?.focus();
  }, [isTabStop, hasFocusInside]);
  const ref = useCallback((found: FocusableElement | null) => {
    element.current = found;
  }, []);
  function onFocus(event: FocusEvent): void {
    // Nested parts hear their children's focus too; only the part itself counts.
    if (event.target !== event.currentTarget) return;
    const focus = state.view.getState().focus;
    if (focus?.block !== target.block || focus.slot !== target.slot) {
      state.view.setState({ focus: target });
    }
  }
  return { ref, tabIndex: isTabStop ? 0 : -1, onFocus };
}

/** Props for the workspace element that holds every stack: the tree, its name, and the key handler (08 §14). */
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
    // An empty workspace is still one Tab stop; otherwise its blocks are (08 §13.3).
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

/** Props for the element around one stack: a named group in the tree (08 §14). */
export function useStackGroup(top: BlockId) {
  const { state } = useAccess();
  const number = sortStacks(state.project.stacks).findIndex((stack) => stack.top === top) + 1;
  return { role: 'group', 'aria-label': fillWords(state.findText('access.stack'), { number }) };
}

/** Props for one drawn block: a tree item with its label, place in the tree and roving focus (08 §14). */
export function useBlockKeyboard(id: BlockId) {
  const { state } = useAccess();
  const focusProps = useRovingFocus({ block: id });
  const isSelected = useStore(state.view, (view) => view.selection.includes(id));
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
    'aria-selected': isSelected,
    'aria-expanded': hasMouths ? block.collapsed !== true : undefined,
  };
}

/** Props for one drawn slot: a button read as "times: 4". Enter opens its picker (08 §14). */
export function useSlotKeyboard(block: BlockId, slot: string) {
  const { state } = useAccess();
  const focusProps = useRovingFocus({ block, slot });
  return { ...focusProps, role: 'button', 'aria-label': describeSlot(state.reading, block, slot) };
}

/** What keyboard move mode is moving and the spot it would drop on now, for the drop preview (08 §13.3). */
export function useKeyboardMove(): { moving: Moving; spot: Spot } | undefined {
  const { state } = useAccess();
  const move = useStore(state.moveStore, (store) => store.move);
  const spot = move?.spots[move.index];
  return move === undefined || spot === undefined ? undefined : { moving: move.moving, spot };
}

/** Gives a function the palette calls on Enter: it adds that block in move mode, at the focused spot (08 §13.3 "P"). */
export function useStartAdding(): (fullName: string) => void {
  const { state, treeElement, hasFocusInside } = useAccess();
  return (fullName) => {
    hasFocusInside.current = true;
    treeElement.current?.focus();
    startMove(state, { kind: 'new', fullName });
  };
}
