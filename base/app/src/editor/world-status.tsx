import { useMemo } from 'react';
import type { BlockId, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { listMisplacedBlocks } from './belongs-inside';
import type { BlockEditor } from './block-editor';
import { findBox } from './find-box';
import { useHiddenFailures } from './hidden-problem';
import type { BlockBox, StackLayout } from './layout-types';
import { TurnOnButton } from './missing-plugin';
import { projectAfterMove } from './move-step';
import { listMovingIds } from './moving-blocks';
import type { MovingBlocks } from './moving-blocks';
import { failureWords } from './run-feedback';
import { listSelectedBlocks } from './selection';
import type { WorkspaceStatus } from './stack-view';
import { belongsInsideWords } from './workspace-panels';
import type { GroupDrag } from './workspace-view';

// The parts of a drag the world draws. Each stays the same object while only the pointer moves,
// so following the pointer redraws only the ghost.
export function useDragParts(editor: BlockEditor) {
  return {
    moving: useStore(editor.workspace, (state) => state.drag?.moving),
    group: useStore(editor.workspace, (state) => state.drag?.group),
    lifted: useStore(editor.workspace, (state) => state.drag?.lifted),
    target: useStore(editor.workspace, (state) => state.drag?.target),
  };
}

type DragParts = ReturnType<typeof useDragParts>;

// While dragging, the world shows the project as the drop would leave it: the blocks below a spot
// move down to make room, and a slot grows to fit. Away from any spot, it shows the blocks lifted out.
export function useShownProject(editor: BlockEditor, project: Project, drag: DragParts): Project {
  const { moving, lifted, target } = drag;
  return useMemo(() => {
    if (moving === undefined || lifted === undefined) return project;
    if (target === undefined) return lifted;
    return projectAfterMove(project, editor.registry, moving, target.spot);
  }, [editor, project, moving, lifted, target]);
}

export function useWorkspaceStatus(
  editor: BlockEditor,
  project: Project,
  drag: DragParts,
): WorkspaceStatus {
  const failed = useStore(editor.feedback.store, (state) => state.failures);
  const failures = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(failed).map(([block, failure]) => [block, failureWords(editor, failure)]),
      ),
    [failed, editor],
  );
  const loopedBlock = useStore(editor.feedback.store, (state) => state.loopedBlock);
  const hiddenFailures = useHiddenFailures(editor, project, failed);
  const misplaced = useMemo(() => listMisplacedBlocks(project, editor.registry), [project, editor]);
  // Only what the drag lifts, never its pointer, so a pointer move redraws no stack.
  const moving = useMemo(
    () => listDraggedIds(project, drag.moving, drag.group),
    [project, drag.moving, drag.group],
  );
  const selection = useStore(editor.view, (state) => state.selection);
  const selected = useMemo(() => listSelectedBlocks(project, selection), [project, selection]);
  return useMemo(
    () => ({
      failures,
      turnOnButton: (box: BlockBox) => (
        <TurnOnButton editor={editor} block={box.id} tabIndex={-1} />
      ),
      hiddenFailures,
      misplaced,
      moving,
      selected,
      loopedBlock,
      loopedWords: editor.findText('editor.loopedBlock'),
      warningWords: (box: BlockBox) =>
        belongsInsideWords(editor, project.blocks[box.id]?.name ?? ''),
      expandWords: editor.findText('editor.expandBadge'),
    }),
    [failures, hiddenFailures, misplaced, moving, selected, loopedBlock, editor, project],
  );
}

// The blocks a drag moves, which show faded where they would drop, or where they were for several.
function listDraggedIds(
  project: Project,
  moving: MovingBlocks | undefined,
  group: GroupDrag | undefined,
): ReadonlySet<BlockId> {
  if (group !== undefined) return listSelectedBlocks(project, group.tops);
  if (moving === undefined) return new Set<BlockId>();
  return listMovingIds(project, moving);
}

// Which stack each glowing block is in, so a glow redraws only its own stack.
export function useRunningByStack(
  editor: BlockEditor,
  layouts: readonly StackLayout[],
): ReadonlyMap<BlockId, ReadonlySet<BlockId>> {
  const running = useStore(editor.feedback.store, (state) => state.running);
  // A block a tool asked to show glows the same way.
  const flashing = useStore(editor.view, (state) => state.flashing);
  return useMemo(() => {
    const byStack = new Map<BlockId, Set<BlockId>>();
    const glowing =
      flashing === undefined ? [...running.values()] : [...running.values(), flashing];
    for (const block of glowing) {
      const top = findBox(layouts, block)?.stack.top;
      if (top === undefined) continue;
      byStack.set(top, (byStack.get(top) ?? new Set()).add(block));
    }
    return byStack;
  }, [running, flashing, layouts]);
}
