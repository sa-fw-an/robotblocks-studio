import { useStore } from 'zustand';
import type { BlockId, Position } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import type { BlockBox, StackLayout } from './layout-types';
import type { PressHandlers } from './pointer-press';
import { screenToWorld } from './pan-zoom';
import { addToSelection } from './selection';
import type { SelectionBox } from './workspace-view';

type Area = { left: number; top: number; right: number; bottom: number };

function areaBetween(first: Position, second: Position): Area {
  return {
    left: Math.min(first.x, second.x),
    top: Math.min(first.y, second.y),
    right: Math.max(first.x, second.x),
    bottom: Math.max(first.y, second.y),
  };
}

function isTouching(stack: StackLayout, block: BlockBox, area: Area): boolean {
  const left = stack.x + block.x;
  const top = stack.y + block.y;
  return (
    left < area.right &&
    left + block.width > area.left &&
    top < area.bottom &&
    top + block.height > area.top
  );
}

// The stacks' own blocks that the box touches; what is inside them comes with them (08 §8).
function listBlocksInBox(editor: BlockEditor, box: SelectionBox): BlockId[] {
  const area = areaBetween(screenToWorld(editor, box.from), screenToWorld(editor, box.to));
  return editor
    .layoutsFor(editor.source.read())
    .flatMap((stack) =>
      stack.boxes
        .filter((block) => block.depth === 1 && isTouching(stack, block, area))
        .map((block) => block.id),
    );
}

function setBox(editor: BlockEditor, box: SelectionBox | undefined): void {
  editor.workspace.setState({ selectionBox: box });
}

/** What a Shift-drag, or a drag in select mode, on empty space does: it draws a box and selects what it touches (08 §8). */
export function makeBoxHandlers(
  editor: BlockEditor,
  from: Position,
  tapAndHold: Pick<PressHandlers, 'onTap' | 'onLongPress'>,
): PressHandlers {
  const follow = (event: PointerEvent): void => {
    setBox(editor, { from, to: { x: event.clientX, y: event.clientY } });
  };
  return {
    ...tapAndHold,
    onDragStart: follow,
    onDragMove: follow,
    onDragEnd: (event) => {
      follow(event);
      const box = editor.workspace.getState().selectionBox;
      setBox(editor, undefined);
      if (box !== undefined) addToSelection(editor.view, listBlocksInBox(editor, box));
    },
    onDragCancel: () => {
      setBox(editor, undefined);
    },
  };
}

/** The selection box while it is drawn, over the blocks. */
export function SelectionBoxView(props: { editor: BlockEditor }) {
  const { editor } = props;
  const box = useStore(editor.workspace, (state) => state.selectionBox);
  const workspace = editor.elements.workspace?.getBoundingClientRect();
  if (box === undefined || workspace === undefined) return null;
  const area = areaBetween(box.from, box.to);
  const style = {
    left: area.left - workspace.left,
    top: area.top - workspace.top,
    width: area.right - area.left,
    height: area.bottom - area.top,
  };
  return <div className="rbs-selection-box" style={style} aria-hidden="true" />;
}
