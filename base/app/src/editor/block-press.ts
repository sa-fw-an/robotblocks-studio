import type { PointerEvent as ReactPointerEvent } from 'react';
import type { BlockId, Position, Project } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import type { BlockActions } from './block-view';
import {
  cancelDrag,
  clientPoint,
  endDrag,
  findGrab,
  moveDrag,
  startDrag,
  startGroupDrag,
} from './drag-control';
import type { BlockBox, SlotBox } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { followPress } from './pointer-press';
import { findPlaces, findStackTop } from './project-places';
import { makePulledOut } from './pull-out';
import { listSelectedBlocks, listSelectedTops, toggleSelected } from './selection';
import { makeFoldStep } from './collapse-steps';

// Whether the last press on a value box was a tap. A long press or a drag ends in a click too,
// and that click must not open the picker.
let wasTapped = false;

function openBlockMenu(editor: BlockEditor, box: BlockBox, at: Position): void {
  editor.workspace.setState({ menu: { kind: 'block', block: box.id, at } });
}

// Shift-click, or a tap in select mode, selects; any other tap runs the stack.
function tapBlock(
  editor: BlockEditor,
  project: Project,
  box: BlockBox,
  isSelecting: boolean,
): void {
  if (isSelecting) toggleSelected(editor.view, project, box.id);
  else editor.runStack(findStackTop(findPlaces(project), box.id));
}

// Dragging a selected block moves every selected block.
function listGroupTops(editor: BlockEditor, project: Project, block: BlockId): BlockId[] {
  const { selection } = editor.view.getState();
  if (!listSelectedBlocks(project, selection).has(block)) return [];
  return listSelectedTops(project, selection);
}

// Where the pointer holds `drawn`: the pressed block, or the value box a value is pulled out of.
function grabOf(editor: BlockEditor, event: ReactPointerEvent, drawn: Element): Position {
  return findGrab(event, drawn, editor.workspace.getState().camera.zoom);
}

function followDrag(editor: BlockEditor) {
  return {
    onDragMove: (moved: PointerEvent) => {
      moveDrag(editor, clientPoint(moved));
    },
    onDragEnd: (moved: PointerEvent) => {
      endDrag(editor, moved);
    },
    onDragCancel: () => {
      cancelDrag(editor);
    },
  };
}

type BlockPress = { box: BlockBox; event: ReactPointerEvent; grab: Position; onTap: () => void };

// A tap on the block body runs its stack; dragging it moves the block and the blocks below.
// A tap on a value box opens its picker from its click instead, so `onTap` says what a tap does.
function pressBlock(editor: BlockEditor, project: Project, press: BlockPress): void {
  const { box, event, grab } = press;
  // Alt/Option-drag moves only this block.
  const moving: MovingBlocks = { kind: 'existing', block: box.id, justThis: event.altKey };
  followPress(event, {
    onTap: press.onTap,
    onLongPress: (at) => {
      openBlockMenu(editor, box, at);
    },
    onDragStart: (moved) => {
      const tops = listGroupTops(editor, project, box.id);
      const isAlone = tops.length === 0 || (tops.length === 1 && tops[0] === box.id);
      if (!isAlone) startGroupDrag(editor, { pressed: box.id, tops }, moved, grab);
      else startDrag(editor, moving, moved, grab);
    },
    ...followDrag(editor),
  });
}

// A tap on a slot opens its picker.
function tapSlot(editor: BlockEditor, box: BlockBox, slot: SlotBox): void {
  const place = { block: box.id, slot: slot.slot };
  editor.view.setState({ openPicker: place, focus: place });
}

type ValuePress = { box: BlockBox; slot: SlotBox; event: ReactPointerEvent };

// A drag on a typed value pulls it out as a plain value block, and the slot goes back to its default.
// A plain value block, or a value no plain block holds (like a dropdown's), drags the whole block.
function pressValue(editor: BlockEditor, project: Project, press: ValuePress): void {
  const { box, slot, event } = press;
  const from = { kind: 'slot' as const, block: box.id, slot: slot.slot, index: slot.index };
  const pulledOut = slot.isWholeBlock ? undefined : makePulledOut(project, editor.registry, from);
  // The click after a tap opens the picker. Opened sooner, a finger's click lands on the picker's backdrop and closes it.
  wasTapped = false;
  const onTap = () => {
    wasTapped = true;
  };
  const block = event.currentTarget.closest('.rbs-block') ?? event.currentTarget;
  if (pulledOut === undefined) {
    pressBlock(editor, project, { box, event, grab: grabOf(editor, event, block), onTap });
    return;
  }
  const grab = grabOf(editor, event, event.currentTarget);
  followPress(event, {
    onTap,
    onLongPress: (at) => {
      openBlockMenu(editor, box, at);
    },
    onDragStart: (moved) => {
      startDrag(editor, pulledOut, moved, grab);
    },
    ...followDrag(editor),
  });
}

function isSelectingPress(editor: BlockEditor, event: ReactPointerEvent): boolean {
  return event.shiftKey || editor.workspace.getState().isSelecting;
}

// A press on a block's body, or on its value box while selecting.
function pressBody(
  editor: BlockEditor,
  project: Project,
  box: BlockBox,
  event: ReactPointerEvent,
): void {
  const isSelecting = isSelectingPress(editor, event);
  const block = event.currentTarget.closest('.rbs-block') ?? event.currentTarget;
  const onTap = () => {
    tapBlock(editor, project, box, isSelecting);
  };
  pressBlock(editor, project, { box, event, grab: grabOf(editor, event, block), onTap });
}

/** What pressing, right-clicking and tapping do on the workspace's blocks. */
export function makeBlockActions(editor: BlockEditor, project: Project): BlockActions {
  return {
    onPress: (box, event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      pressBody(editor, project, box, event);
    },
    onValuePress: (box, slot, event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      // While selecting, a value box is part of its block: it must not open its picker or come out.
      if (isSelectingPress(editor, event)) pressBody(editor, project, box, event);
      else pressValue(editor, project, { box, slot, event });
    },
    onMenu: (box, at) => {
      openBlockMenu(editor, box, at);
    },
    onSlotClick: (box, slot, isFromKey) => {
      if (isFromKey || wasTapped) tapSlot(editor, box, slot);
      wasTapped = false;
    },
    onWarningTap: (box) => {
      const isOpen = editor.workspace.getState().warningBlock === box.id;
      editor.workspace.setState({ warningBlock: isOpen ? undefined : box.id });
    },
    onHiddenCountTap: (box) => {
      editor.source.apply(makeFoldStep(project, box.id, false));
    },
  };
}
