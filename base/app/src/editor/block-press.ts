import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Position, Project } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import type { BlockActions } from './block-view';
import { cancelDrag, endDrag, moveDrag, startDrag } from './drag-control';
import type { BlockBox, SlotBox } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { followPress } from './pointer-press';
import { findPlaces, findStackTop } from './project-places';

function openBlockMenu(editor: BlockEditor, box: BlockBox, at: Position): void {
  editor.workspace.setState({ menu: { kind: 'block', block: box.id, at } });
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
  const rect = event.currentTarget.getBoundingClientRect();
  const zoom = editor.workspace.getState().camera.zoom;
  const grab = { x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom };
  // Alt/Option-drag moves only this block (08 §6.1).
  const moving: MovingBlocks = { kind: 'existing', block: box.id, justThis: event.altKey };
  followPress(event, {
    onTap: () => {
      editor.runStack(findStackTop(findPlaces(project), box.id));
    },
    onLongPress: (at) => {
      openBlockMenu(editor, box, at);
    },
    onDragStart: (moved) => {
      startDrag(editor, moving, moved, grab);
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
      editor.workspace.setState({ warningBlock: box.id });
    },
  };
}
