import type { PointerEvent as ReactPointerEvent } from 'react';
import type { BlockId, Position, Project } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import type { BlockActions } from './block-view';
import { cancelDrag, endDrag, findGrab, moveDrag, startDrag, startGroupDrag } from './drag-control';
import type { BlockBox, SlotBox } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { followPress } from './pointer-press';
import { findPlaces, findStackTop } from './project-places';
import { listSelectedBlocks, listSelectedTops, toggleSelected } from './selection';

function openBlockMenu(editor: BlockEditor, box: BlockBox, at: Position): void {
  editor.workspace.setState({ menu: { kind: 'block', block: box.id, at } });
}

// Shift-click, or a tap in select mode, selects; any other tap runs the stack (08 §6.1, §8).
function tapBlock(
  editor: BlockEditor,
  project: Project,
  box: BlockBox,
  isSelecting: boolean,
): void {
  if (isSelecting) toggleSelected(editor.view, box.id);
  else editor.runStack(findStackTop(findPlaces(project), box.id));
}

// Dragging a selected block moves every selected block, when there are two or more (08 §8).
function listGroupTops(editor: BlockEditor, project: Project, block: BlockId): BlockId[] {
  const { selection } = editor.view.getState();
  if (!listSelectedBlocks(project, selection).has(block)) return [];
  return listSelectedTops(project, selection);
}

// A tap on the block body runs its stack; dragging it moves the block and the blocks below (08 §6.1).
function pressBlock(
  editor: BlockEditor,
  project: Project,
  box: BlockBox,
  event: ReactPointerEvent,
): void {
  if (event.button !== 0) return;
  event.stopPropagation();
  const grab = findGrab(event, event.currentTarget, editor.workspace.getState().camera.zoom);
  // Alt/Option-drag moves only this block (08 §6.1).
  const moving: MovingBlocks = { kind: 'existing', block: box.id, justThis: event.altKey };
  const isSelecting = event.shiftKey || editor.workspace.getState().isSelecting;
  followPress(event, {
    onTap: () => {
      tapBlock(editor, project, box, isSelecting);
    },
    onLongPress: (at) => {
      openBlockMenu(editor, box, at);
    },
    onDragStart: (moved) => {
      const tops = listGroupTops(editor, project, box.id);
      if (tops.length > 1) startGroupDrag(editor, { pressed: box.id, tops }, moved, grab);
      else startDrag(editor, moving, moved, grab);
    },
    onDragMove: (moved) => {
      moveDrag(editor, moved);
    },
    onDragEnd: (moved) => {
      endDrag(editor, moved);
    },
    onDragCancel: () => {
      cancelDrag(editor);
    },
  });
}

// A tap on a slot opens its picker (08 §6.1, §11).
function tapSlot(editor: BlockEditor, box: BlockBox, slot: SlotBox): void {
  const place = { block: box.id, slot: slot.slot };
  editor.view.setState({ openPicker: place, focus: place });
}

/** What pressing, right-clicking and tapping do on the workspace's blocks. */
export function makeBlockActions(editor: BlockEditor, project: Project): BlockActions {
  return {
    onPress: (box, event) => {
      pressBlock(editor, project, box, event);
    },
    onMenu: (box, at) => {
      openBlockMenu(editor, box, at);
    },
    onSlotTap: (box, slot) => {
      tapSlot(editor, box, slot);
    },
    onWarningTap: (box) => {
      const isOpen = editor.workspace.getState().warningBlock === box.id;
      editor.workspace.setState({ warningBlock: isOpen ? undefined : box.id });
    },
  };
}
