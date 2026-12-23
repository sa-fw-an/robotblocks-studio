import './editor.css';
import { useEffect, useMemo, useState } from 'react';
import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { useKeyboardMove, useWorkspaceTree } from '../access/access-hooks';
import { useAccess } from '../access/access-provider';
import type { Spot } from '../spots';
import { useAnnounceFailures } from './announce-failures';
import { useAutoScroll } from './auto-scroll';
import type { BlockEditor } from './block-editor';
import { makeBlockActions } from './block-press';
import { DragGhost } from './drag-ghost';
import { useAnnounceHiddenBlocks, useShowBlocksForWork } from './hide-blocks';
import { OpenMenu } from './menus';
import { OtherPeople } from './other-people';
import { useLetGoOfDrag } from './let-go-of-drag';
import { useOpenView } from './open-view';
import { panToBlock } from './pan-zoom';
import { findBox } from './find-box';
import { useReportPlace } from './report-place';
import { findSpotPoint } from './spot-targets';
import { SlotPicker } from './slot-picker';
import { ThumbnailsContext } from './thumbnails';
import { findDrawnArea, StackView } from './stack-view';
import type { Size } from './stack-view';
import { openWorkspaceMenu, useWorkspaceGestures } from './use-workspace-gestures';
import { pressWorkspaceKey } from './workspace-keys';
import { BlockBubble, WorkspaceButtons } from './workspace-panels';
import { OffScreenMarks } from './off-screen-marks';
import { TrashPanel } from './trash-panel';
import { SaveMyBlockForm } from './my-block-form';
import { useAnnounceSelection, useDropHiddenSelection } from './announce-selection';
import { SelectionBar } from './selection-bar';
import { SelectionBoxView } from './selection-box';
import { pressSelectionKey } from './selection-keys';
import { WorkspaceGrid } from './workspace-grid';
import {
  useDragParts,
  useRunningByStack,
  useShownProject,
  useWorkspaceStatus,
} from './world-status';
import { useProject } from '../window/use-project';

// Where keyboard move mode would drop the blocks now.
type DropPreview = { spot: Spot; point: Position; width: number };

const KEYBOARD_MARK_WIDTH = 120;
const NOTHING_RUNNING: ReadonlySet<BlockId> = new Set();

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

// Off-screen blocks are not drawn, so a block that gets keyboard focus is brought into view first.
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

// Keyboard move mode shows a bar or an outlined slot where the blocks would drop.
function useKeyboardPreview(editor: BlockEditor, project: Project): DropPreview | undefined {
  const keyboardMove = useKeyboardMove();
  if (keyboardMove === undefined) return undefined;
  const point = findSpotPoint(keyboardMove.spot, editor.layoutsFor(project));
  return point === undefined
    ? undefined
    : { spot: keyboardMove.spot, point, width: KEYBOARD_MARK_WIDTH };
}

// Stack spots show a bar where the blocks will go; slot spots get a thick outline instead.
function DropMark(props: { preview: DropPreview | undefined }) {
  const { preview } = props;
  if (preview === undefined || preview.spot.kind === 'slot') return null;
  const style = { left: preview.point.x, top: preview.point.y, width: preview.width };
  return <div className="rbs-drop-mark" style={style} />;
}

// The world layer holds every stack, laid out once at 100%; zoom is one CSS scale on it.
function World(props: { editor: BlockEditor; project: Project }) {
  const { editor, project } = props;
  const camera = useStore(editor.workspace, (state) => state.camera);
  const drag = useDragParts(editor);
  const size = useWorkspaceSize(editor);
  const preview = useKeyboardPreview(editor, project);
  const shownProject = useShownProject(editor, project, drag);
  const layouts = editor.layoutsFor(shownProject);
  const running = useRunningByStack(editor, layouts);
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
            slotTarget !== undefined && findBox(layouts, slotTarget.block)?.stack.top === layout.top
              ? slotTarget
              : undefined
          }
        />
      ))}
      <DropMark preview={preview} />
      <OtherPeople editor={editor} project={shownProject} {...{ layouts, area }} />
    </div>
  );
}

// The buttons, panels, menus and pickers drawn over the blocks.
function WorkspaceOverlays({ editor }: { editor: BlockEditor }) {
  return (
    <>
      <OffScreenMarks editor={editor} />
      <WorkspaceButtons editor={editor} />
      <SelectionBar editor={editor} />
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

function WorkspaceArea({ editor }: { editor: BlockEditor }) {
  const project = useProject(editor.source);
  const pressEmptySpace = useWorkspaceGestures(editor);
  const tree = useWorkspaceTree();
  const access = useAccess().state;
  useAutoScroll(editor);
  useOpenView(editor);
  useFocusInView(editor);
  useAnnounceSelection(editor);
  useShowBlocksForWork(editor);
  useAnnounceHiddenBlocks(editor);
  const isHidingBlocks = useStore(editor.workspace, (state) => state.isHidingBlocks);
  return (
    <div className="rbs-editor-workspace" data-blocks-hidden={isHidingBlocks || undefined}>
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
          // A selection takes the keys first, except in keyboard move mode, which owns its keys.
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

/** The workspace: every stack of the project, redrawn after every change. Mount it in the `workspace` space. */
export function Workspace({ editor }: { editor: BlockEditor }) {
  useReportPlace(editor);
  useLetGoOfDrag(editor);
  useDropHiddenSelection(editor);
  return (
    <ThumbnailsContext value={editor.thumbnails}>
      <WorkspaceArea editor={editor} />
    </ThumbnailsContext>
  );
}
