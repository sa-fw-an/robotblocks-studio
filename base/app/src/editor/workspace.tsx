import './editor.css';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { useKeyboardMove, useWorkspaceTree } from '../access/access-hooks';
import { useAccess } from '../access/access-provider';
import { useScreenFrames } from '../screen-frames';
import type { Spot } from '../spots';
import { useAnnounceFailures } from './announce-failures';
import { listMisplacedBlocks } from './belongs-inside';
import type { BlockEditor } from './block-editor';
import { makeBlockActions } from './block-press';
import { DragGhost } from './drag-ghost';
import { OpenMenu } from './menus';
import { listMovingIds } from './moving-blocks';
import { projectAfterMove } from './move-step';
import type { MovingBlocks } from './moving-blocks';
import { panToBlock } from './pan-zoom';
import { failureWords } from './run-feedback';
import { useHiddenFailures } from './hidden-problem';
import { findSpotPoint } from './spot-targets';
import { SlotPicker } from './slot-picker';
import { StackView } from './stack-view';
import type { DrawnArea, WorkspaceStatus } from './stack-view';
import type { BlockBox, StackLayout } from './layout-types';
import { openWorkspaceMenu, useWorkspaceGestures } from './use-workspace-gestures';
import { pressWorkspaceKey } from './workspace-keys';
import { BlockBubble, WorkspaceButtons, belongsInsideWords } from './workspace-panels';
import { TrashPanel } from './trash-panel';
import { SaveMyBlockForm } from './my-block-form';
import { useAnnounceSelection } from './announce-selection';
import { listSelectedBlocks } from './selection';
import { SelectionBoxView } from './selection-box';
import { pressSelectionKey } from './selection-keys';
import type { Camera, GroupDrag } from './workspace-view';
import { WorkspaceGrid } from './workspace-grid';

type Size = { width: number; height: number };

// Where keyboard move mode would drop the blocks now (08 §13.3).
type DropPreview = { spot: Spot; point: Position; width: number };

const KEYBOARD_MARK_WIDTH = 120;
// The drawn area grows out to whole steps of this many px, so a small pan or zoom redraws nothing (08 §15).
const AREA_STEP = 256;
const NOTHING_RUNNING: ReadonlySet<BlockId> = new Set();

function stepDown(value: number): number {
  return Math.floor(value / AREA_STEP) * AREA_STEP;
}

function stepUp(value: number): number {
  return Math.ceil(value / AREA_STEP) * AREA_STEP;
}

// Before the workspace is measured, everything is drawn, so nothing is ever missing.
function findDrawnArea(camera: Camera, size: Size): DrawnArea | undefined {
  if (size.width === 0 || size.height === 0) return undefined;
  const width = size.width / camera.zoom;
  const height = size.height / camera.zoom;
  const left = -camera.x / camera.zoom;
  const top = -camera.y / camera.zoom;
  return {
    left: stepDown(left - width),
    top: stepDown(top - height),
    right: stepUp(left + 2 * width),
    bottom: stepUp(top + 2 * height),
  };
}

function useWorkspaceSize(editor: BlockEditor): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const element = editor.elements.workspace;
    if (element === null) return undefined;
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [editor]);
  return size;
}

// Highlights are applied once per screen frame, so a glow costs a class change at most (07 §5, 08 §12).
function useHighlightFrames(editor: BlockEditor): void {
  const showFrame = useCallback(() => {
    editor.feedback.showDueHighlights();
  }, [editor]);
  useScreenFrames(showFrame);
}

// Off-screen blocks are not drawn, so a block that gets keyboard focus is brought into view first (08 §15).
// A press on the workspace focuses what it pressed; panning then would move it from under the finger.
function useFocusInView(editor: BlockEditor): void {
  useEffect(() => {
    let isPressOnWorkspace = false;
    function rememberPress(event: PointerEvent): void {
      const workspace = editor.elements.workspace;
      isPressOnWorkspace =
        event.target instanceof Node && workspace?.contains(event.target) === true;
    }
    function rememberKey(): void {
      isPressOnWorkspace = false;
    }
    window.addEventListener('pointerdown', rememberPress, true);
    window.addEventListener('keydown', rememberKey, true);
    const stopListening = editor.view.subscribe((state, before) => {
      const block = state.focus?.block;
      if (block === undefined || block === before.focus?.block || isPressOnWorkspace) return;
      panToBlock(editor, block);
    });
    return () => {
      window.removeEventListener('pointerdown', rememberPress, true);
      window.removeEventListener('keydown', rememberKey, true);
      stopListening();
    };
  }, [editor]);
}

// Keyboard move mode shows a bar or an outlined slot where the blocks would drop (08 §13.3).
function useKeyboardPreview(editor: BlockEditor, project: Project): DropPreview | undefined {
  const keyboardMove = useKeyboardMove();
  if (keyboardMove === undefined) return undefined;
  const point = findSpotPoint(keyboardMove.spot, editor.layoutsFor(project));
  return point === undefined
    ? undefined
    : { spot: keyboardMove.spot, point, width: KEYBOARD_MARK_WIDTH };
}

// The parts of a drag the world draws. Each stays the same object while only the pointer moves,
// so following the pointer redraws only the ghost (08 §15).
function useDragParts(editor: BlockEditor) {
  return {
    moving: useStore(editor.workspace, (state) => state.drag?.moving),
    group: useStore(editor.workspace, (state) => state.drag?.group),
    lifted: useStore(editor.workspace, (state) => state.drag?.lifted),
    target: useStore(editor.workspace, (state) => state.drag?.target),
  };
}

type DragParts = ReturnType<typeof useDragParts>;

// While dragging, the world shows the project as the drop would leave it: the blocks below a spot
// move down to make room, and a slot grows to fit. Away from any spot, it shows the blocks lifted out (08 §6.3).
function useShownProject(editor: BlockEditor, project: Project, drag: DragParts): Project {
  const { moving, lifted, target } = drag;
  return useMemo(() => {
    if (moving === undefined || lifted === undefined) return project;
    if (target === undefined) return lifted;
    return projectAfterMove(project, editor.registry, moving, target.spot);
  }, [editor, project, moving, lifted, target]);
}

function useWorkspaceStatus(
  editor: BlockEditor,
  project: Project,
  drag: DragParts,
): WorkspaceStatus {
  const failed = useStore(editor.feedback.store, (state) => state.failures);
  const failures = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(failed).map(([block, failure]) => [
          block,
          failureWords(editor.findText, failure),
        ]),
      ),
    [failed, editor],
  );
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
      hiddenFailures,
      misplaced,
      moving,
      selected,
      warningWords: (box: BlockBox) =>
        belongsInsideWords(editor, project.blocks[box.id]?.name ?? ''),
      expandWords: editor.findText('editor.expandBadge'),
    }),
    [failures, hiddenFailures, misplaced, moving, selected, editor, project],
  );
}

// The blocks a drag moves, which show faded where they would drop, or where they were for several (08 §6.3, §8).
function listDraggedIds(
  project: Project,
  moving: MovingBlocks | undefined,
  group: GroupDrag | undefined,
): ReadonlySet<BlockId> {
  if (group !== undefined) return listSelectedBlocks(project, group.tops);
  if (moving === undefined) return new Set<BlockId>();
  return listMovingIds(project, moving);
}

// Which stack each block is in, so a glow or a target slot redraws only its own stack (08 §12).
function useStackOfBlock(layouts: readonly StackLayout[]): ReadonlyMap<BlockId, BlockId> {
  return useMemo(
    () =>
      new Map(
        layouts.flatMap((layout) =>
          layout.boxes.map((box): [BlockId, BlockId] => [box.id, layout.top]),
        ),
      ),
    [layouts],
  );
}

function useRunningByStack(
  editor: BlockEditor,
  stackOf: ReadonlyMap<BlockId, BlockId>,
): ReadonlyMap<BlockId, ReadonlySet<BlockId>> {
  const running = useStore(editor.feedback.store, (state) => state.running);
  return useMemo(() => {
    const byStack = new Map<BlockId, Set<BlockId>>();
    for (const block of running.values()) {
      const top = stackOf.get(block);
      if (top === undefined) continue;
      byStack.set(top, (byStack.get(top) ?? new Set()).add(block));
    }
    return byStack;
  }, [running, stackOf]);
}

// Stack spots show a bar where the blocks will go; slot spots get a thick outline instead (08 §6.3).
function DropMark(props: { preview: DropPreview | undefined }) {
  const { preview } = props;
  if (preview === undefined || preview.spot.kind === 'slot') return null;
  const style = { left: preview.point.x, top: preview.point.y, width: preview.width };
  return <div className="rbs-drop-mark" style={style} />;
}

// The world layer holds every stack, laid out once at 100%; zoom is one CSS scale on it (08 §7).
function World(props: { editor: BlockEditor; project: Project }) {
  const { editor, project } = props;
  const camera = useStore(editor.workspace, (state) => state.camera);
  const drag = useDragParts(editor);
  const size = useWorkspaceSize(editor);
  const preview = useKeyboardPreview(editor, project);
  const layouts = editor.layoutsFor(useShownProject(editor, project, drag));
  const stackOf = useStackOfBlock(layouts);
  const running = useRunningByStack(editor, stackOf);
  const status = useWorkspaceStatus(editor, project, drag);
  const actions = useMemo(() => makeBlockActions(editor, project), [editor, project]);
  useAnnounceFailures(editor);
  const area = findDrawnArea(camera, size);
  const slotTarget = preview?.spot.kind === 'slot' ? preview.spot : undefined;
  const transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
  return (
    <div className="rbs-world" style={{ transform }}>
      {layouts.map((layout) => (
        <StackView
          key={layout.top}
          layout={layout}
          area={area}
          status={status}
          actions={actions}
          running={running.get(layout.top) ?? NOTHING_RUNNING}
          slotTarget={
            slotTarget !== undefined && stackOf.get(slotTarget.block) === layout.top
              ? slotTarget
              : undefined
          }
        />
      ))}
      <DropMark preview={preview} />
    </div>
  );
}

// The buttons, panels, menus and pickers drawn over the blocks.
function WorkspaceOverlays({ editor }: { editor: BlockEditor }) {
  return (
    <>
      <WorkspaceButtons editor={editor} />
      <TrashPanel editor={editor} />
      <BlockBubble editor={editor} />
      <SaveMyBlockForm editor={editor} />
      <OpenMenu editor={editor} />
      <DragGhost editor={editor} />
      <SelectionBoxView editor={editor} />
      <SlotPicker editor={editor} />
    </>
  );
}

/** The workspace: every stack of the project, redrawn after every change. Mount it in the `workspace` space (08 §7, 09 §3). */
export function Workspace({ editor }: { editor: BlockEditor }) {
  const project = useSyncExternalStore(
    (listener) => editor.source.subscribe(listener),
    () => editor.source.read(),
  );
  const pressEmptySpace = useWorkspaceGestures(editor);
  const tree = useWorkspaceTree();
  const access = useAccess().state;
  useHighlightFrames(editor);
  useFocusInView(editor);
  useAnnounceSelection(editor);
  return (
    <div className="rbs-editor-workspace">
      <WorkspaceGrid editor={editor} />
      <div
        {...tree}
        ref={(element) => {
          editor.elements.workspace = element;
          tree.ref(element);
        }}
        className="rbs-surface"
        onPointerDown={pressEmptySpace}
        onContextMenu={(event) => {
          event.preventDefault();
          openWorkspaceMenu(editor, { x: event.clientX, y: event.clientY });
        }}
        onKeyDown={(event) => {
          // A selection takes the keys first, except in keyboard move mode, which owns its keys (08 §13.3).
          const isMoving = access.moveStore.getState().move !== undefined;
          if (!isMoving && pressSelectionKey(editor, access.announcer, event)) return;
          tree.onKeyDown(event);
          if (!event.defaultPrevented) pressWorkspaceKey(editor, event);
        }}
      >
        <World editor={editor} project={project} />
      </div>
      <WorkspaceOverlays editor={editor} />
    </div>
  );
}
