import { memo } from 'react';
import { useStore } from 'zustand';
import { isRightToLeft } from '../reading-direction';
import type { BlockEditor } from './block-editor';
import { BlockPicture } from './block-parts';
import type { Position } from '@rbs/plugin-api';
import type { BlockBox, StackLayout } from './layout-types';

type GhostProps = { chunk: StackLayout; grab: Position; zoom: number };

// Below and right of the pointer, no more than one screen can show, so a tall stack stays a few pictures (08 §15).
function canShow(box: BlockBox, { grab, zoom }: GhostProps): boolean {
  return box.y < grab.y + window.innerHeight / zoom && box.x < grab.x + window.innerWidth / zoom;
}

// The pictures are drawn once for the whole drag; following the pointer only changes the transform (08 §15).
const GhostBlocks = memo(function GhostBlocks(props: GhostProps) {
  return props.chunk.boxes
    .filter((box) => canShow(box, props))
    .map((box) => <BlockPicture key={box.id} box={box} />);
});

/** The dragged blocks, following the pointer anywhere on the page. It moves by a CSS transform only (08 §15). */
export function DragGhost(props: { editor: BlockEditor }) {
  const { editor } = props;
  const drag = useStore(editor.workspace, (state) => state.drag);
  const zoom = useStore(editor.workspace, (state) => state.camera.zoom);
  if (drag === undefined) return null;
  // Mirrored, the ghost hangs to the left of its top-right corner, like the workspace's blocks (08 §4.3).
  const isMirrored = isRightToLeft(editor.elements.workspace);
  const across = isMirrored ? -zoom : zoom;
  const corner = drag.pointer.x - drag.grab.x * across;
  const top = drag.pointer.y - drag.grab.y * zoom;
  return (
    <div
      className={drag.isOverTrash ? 'rbs-ghost is-over-trash' : 'rbs-ghost'}
      style={{ transform: `translate(${corner}px, ${top}px) scale(${across}, ${zoom})` }}
      aria-hidden="true"
      data-testid="drag-ghost"
    >
      <GhostBlocks chunk={drag.chunk} grab={drag.grab} zoom={zoom} />
    </div>
  );
}
