import './editor.css';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { BlockId, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { listMisplacedBlocks } from './belongs-inside';
import type { BlockEditor } from './block-editor';
import { makeBlockActions } from './block-press';
import { DragGhost } from './drag-ghost';
import { OpenMenu } from './menus';
import { listMovingIds } from './moving-blocks';
import { PickerMount } from './picker-mount';
import { StackView } from './stack-view';
import type { DrawnArea, WorkspaceStatus } from './stack-view';
import { openWorkspaceMenu, useWorkspaceGestures } from './use-workspace-gestures';
import { pressWorkspaceKey } from './workspace-keys';
import { BlockBubble, TrashPanel, WorkspaceButtons, belongsInsideWords } from './workspace-panels';
import type { Camera, DragState } from './workspace-view';

type Size = { width: number; height: number };

// Before the workspace is measured, everything is drawn, so nothing is ever missing.
function findDrawnArea(camera: Camera, size: Size): DrawnArea | undefined {
  if (size.width === 0 || size.height === 0) return undefined;
  const width = size.width / camera.zoom;
  const height = size.height / camera.zoom;
  const left = -camera.x / camera.zoom;
  const top = -camera.y / camera.zoom;
  return {
    left: left - width,
    top: top - height,
    right: left + 2 * width,
    bottom: top + 2 * height,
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
  useEffect(() => {
    let frame = 0;
    const showFrame = (): void => {
      editor.feedback.showDueHighlights();
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [editor]);
}

function useWorkspaceStatus(
  editor: BlockEditor,
  project: Project,
  drag: DragState | undefined,
): WorkspaceStatus {
  const feedback = useStore(editor.feedback.store);
  const misplaced = useMemo(() => listMisplacedBlocks(project, editor.registry), [project, editor]);
  const moving = useMemo(
    () =>
      drag?.moving.kind === 'existing' ? listMovingIds(project, drag.moving) : new Set<BlockId>(),
    [project, drag?.moving],
  );
  const target = drag?.target?.spot;
  return {
    running: new Set(feedback.running.values()),
    failures: feedback.failures,
    misplaced,
    moving,
    isSlotTarget: (box, slot) =>
      target?.kind === 'slot' &&
      target.block === box.id &&
      target.slot === slot.slot &&
      target.index === slot.index,
    warningWords: (box) => belongsInsideWords(editor, project.blocks[box.id]?.name ?? ''),
  };
}

// Stack spots show a bar where the blocks will go; slot spots get a thick outline instead (08 §6.3).
function DropMark(props: { drag: DragState | undefined }) {
  const target = props.drag?.target;
  if (props.drag === undefined || target === undefined || target.spot.kind === 'slot') return null;
  const style = { left: target.point.x, top: target.point.y, width: props.drag.chunk.width };
  return <div className="rbs-drop-mark" style={style} />;
}

// The world layer holds every stack, laid out once at 100%; zoom is one CSS scale on it (08 §7).
function World(props: { editor: BlockEditor; project: Project }) {
  const { editor, project } = props;
  const camera = useStore(editor.workspace, (state) => state.camera);
  const drag = useStore(editor.workspace, (state) => state.drag);
  const size = useWorkspaceSize(editor);
  const status = useWorkspaceStatus(editor, project, drag);
  const actions = makeBlockActions(editor, project);
  const area = findDrawnArea(camera, size);
  const transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
  return (
    <div className="rbs-world" style={{ transform }}>
      {editor.layoutsFor(project).map((layout) => (
        <StackView key={layout.top} layout={layout} area={area} status={status} actions={actions} />
      ))}
      <DropMark drag={drag} />
      <PickerMount editor={editor} project={project} />
    </div>
  );
}

/** The workspace: every stack of the project, redrawn after every change. Mount it in the `workspace` space (08 §7, 09 §3). */
export function Workspace(props: { editor: BlockEditor }) {
  const { editor } = props;
  const project = useSyncExternalStore(
    (listener) => editor.source.subscribe(listener),
    () => editor.source.read(),
  );
  const pressEmptySpace = useWorkspaceGestures(editor);
  useHighlightFrames(editor);
  return (
    <div className="rbs-workspace">
      <div
        ref={(element) => {
          editor.elements.workspace = element;
        }}
        className="rbs-surface"
        role="tree"
        aria-label={editor.findText('editor.workspace')}
        tabIndex={0}
        onPointerDown={pressEmptySpace}
        onContextMenu={(event) => {
          event.preventDefault();
          openWorkspaceMenu(editor, { x: event.clientX, y: event.clientY });
        }}
        onKeyDown={(event) => {
          pressWorkspaceKey(editor, event);
        }}
      >
        <World editor={editor} project={project} />
      </div>
      <WorkspaceButtons editor={editor} />
      <TrashPanel editor={editor} />
      <BlockBubble editor={editor} />
      <OpenMenu editor={editor} />
      <DragGhost editor={editor} />
    </div>
  );
}
