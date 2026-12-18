import type { KeyboardEvent } from 'react';
import type { BlockId, Position } from '@rbs/plugin-api';
import { keyAsLeftToRight } from '../reading-direction';
import type { BlockEditor } from './block-editor';
import { makeGroupMoveStep } from './block-steps';
import { findPlaces, findStackTop } from './project-places';
import { listSelectedTops } from './selection';

// How far one Shift + arrow press moves a stack, in world px.
const STACK_STEP = 20;

const STACK_ARROWS: Record<string, Position> = {
  ArrowLeft: { x: -STACK_STEP, y: 0 },
  ArrowRight: { x: STACK_STEP, y: 0 },
  ArrowUp: { x: 0, y: -STACK_STEP },
  ArrowDown: { x: 0, y: STACK_STEP },
};

// The selected blocks' stacks, or else the focused block's stack. Each stack counts once.
function listStacksToMove(editor: BlockEditor): BlockId[] {
  const project = editor.source.read();
  const { selection, focus } = editor.view.getState();
  const chosen = selection.length > 0 ? listSelectedTops(project, selection) : [];
  if (chosen.length === 0 && focus !== undefined && focus.block in project.blocks) {
    chosen.push(focus.block);
  }
  const places = findPlaces(project);
  return [...new Set(chosen.map((block) => findStackTop(places, block)))];
}

/** Shift + arrows move the selected stacks, or the focused block's stack, 20 px as one edit step. True when the key was used. */
// Plain arrows stay the block tree's keys, so moving between blocks still works.
export function pressStackArrowKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (!event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
  if (editor.view.getState().openPicker !== undefined) return false;
  const step = STACK_ARROWS[keyAsLeftToRight(event)];
  if (step === undefined) return false;
  const tops = listStacksToMove(editor);
  if (tops.length === 0) return false;
  event.preventDefault();
  const project = editor.source.read();
  const moves = project.stacks
    .filter((stack) => tops.includes(stack.top))
    .map((stack) => ({ top: stack.top, to: { x: stack.x + step.x, y: stack.y + step.y } }));
  editor.source.apply(makeGroupMoveStep(project, moves));
  return true;
}
