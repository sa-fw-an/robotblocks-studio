import type { BlockId, Position, Project } from '@rbs/plugin-api';
import type { AccessParts } from '../access/access-state';
import type { Announcer } from '../access/announcer';
import type { EditorActions, EditRules, Moving } from '../access/edit-rules';
import { isRightToLeft, startEdge } from '../reading-direction';
import type { Spot } from '../spots';
import { copyToClipboard, deleteBlocks, duplicateBlocks } from './block-actions';
import type { BlockEditor } from './block-editor';
import { makeNewBlock } from './block-steps';
import { makeMoveStep } from './move-step';
import { pullOutBeside } from './pull-out';
import type { MovingBlocks } from './moving-blocks';
import { findSpots } from './spots';
import { templateToMoving } from './template-blocks';
import { toWorld } from './workspace-view';

// "New stack here" sits this far to the right of the stack it is beside (08 §13.3).
const NEW_STACK_GAP = 40;
// With no stack to sit beside, a new stack goes near the top-left of the view, as a tapped palette block does.
const VIEW_MARGIN = 40;

// The keyboard picks up a block with every block below it, as a drag does (08 §6.1, §13.3).
function toMovingBlocks(
  editor: BlockEditor,
  project: Project,
  moving: Moving,
): MovingBlocks | undefined {
  if (moving.kind === 'blocks') return { kind: 'existing', block: moving.top, justThis: false };
  if (moving.kind === 'template')
    return templateToMoving(editor.registry, project, moving.fullName);
  const definition = editor.registry.blocks.get(moving.fullName);
  if (definition === undefined) return undefined;
  const loose = makeNewBlock(moving.fullName, definition, project);
  return { kind: 'new', top: loose.top, blocks: loose.blocks };
}

// Beside the stack the moving blocks come from, or the stack with focus when adding a new block (08 §13.3).
function findNewStackPlace(editor: BlockEditor, project: Project, moving: Moving): Position {
  const besideBlock = moving.kind === 'blocks' ? moving.top : editor.view.getState().focus?.block;
  const beside = editor
    .layoutsFor(project)
    .find((stack) => stack.boxes.some((box) => box.id === besideBlock));
  if (beside !== undefined) return { x: beside.x + beside.width + NEW_STACK_GAP, y: beside.y };
  const corner = toWorld(editor.workspace.getState().camera, { x: VIEW_MARGIN, y: VIEW_MARGIN });
  return { x: Math.round(corner.x), y: Math.round(corner.y) };
}

/** The keyboard's connection rules, filled with the editor's own spots and move steps, so both behave the same. */
function makeEditRules(editor: BlockEditor): EditRules {
  return {
    findSpots(project, moving): Spot[] {
      const blocks = toMovingBlocks(editor, project, moving);
      if (blocks === undefined) return [];
      const newStackAt = findNewStackPlace(editor, project, moving);
      return findSpots(project, editor.registry, blocks, newStackAt);
    },
    makeMoveStep(project, moving, spot) {
      const blocks = toMovingBlocks(editor, project, moving);
      return blocks === undefined
        ? undefined
        : makeMoveStep(project, editor.registry, blocks, spot);
    },
  };
}

// The block menu opens just under the block, as a right-click there would (08 §10).
function openBlockMenu(editor: BlockEditor, block: BlockId): void {
  const element = editor.elements.workspace?.querySelector(`[data-block="${block}"]`);
  const rect = element?.getBoundingClientRect();
  const isMirrored = isRightToLeft(element ?? null);
  const at =
    rect === undefined ? { x: 0, y: 0 } : { x: startEdge(rect, isMirrored), y: rect.bottom };
  editor.workspace.setState({ menu: { kind: 'block', block, at } });
}

function makeEditorActions(editor: BlockEditor): EditorActions {
  return {
    runStack: (top) => {
      editor.runStack(top);
    },
    // The same delete as the block menu's: just this block, into the trash (08 §8, §9).
    deleteBlock: (block) => {
      deleteBlocks(editor, block, true);
    },
    openBlockMenu: (block) => {
      openBlockMenu(editor, block);
    },
    focusPalettes: () => {
      editor.elements.palette
        ?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')
        ?.focus();
    },
    showHelp: (block) => {
      editor.workspace.setState({ helpBlock: block });
    },
    // The copy is made before the delete, so the clipboard holds what was cut.
    cutBlocks: (block) => {
      void copyToClipboard(editor, block);
      deleteBlocks(editor, block, false);
    },
    duplicateBlocks: (block) => duplicateBlocks(editor, block, false),
    pullOutValue: (block, slot) =>
      pullOutBeside(editor.source, editor.registry, { kind: 'slot', block, slot }),
  };
}

/** Everything the keyboard layer needs, from one block editor and the app's one announcer (08 §13.3, §14). */
export function makeKeyboardParts(editor: BlockEditor, announcer: Announcer): AccessParts {
  return {
    source: editor.source,
    view: editor.view,
    findText: editor.findText,
    lookUp: editor.findLook,
    findSlotType: (fullName) => editor.registry.slotTypes.get(fullName),
    rules: makeEditRules(editor),
    actions: makeEditorActions(editor),
    announcer,
  };
}
