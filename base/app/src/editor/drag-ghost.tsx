import { useStore } from 'zustand';
import type { BlockEditor } from './block-editor';
import { BlockPicture } from './block-parts';

/** The dragged blocks, following the pointer anywhere on the page. It moves by a CSS transform only (08 §15). */
export function DragGhost(props: { editor: BlockEditor }) {
  const { editor } = props;
  const drag = useStore(editor.workspace, (state) => state.drag);
  const zoom = useStore(editor.workspace, (state) => state.camera.zoom);
  if (drag === undefined) return null;
  const left = drag.pointer.x - drag.grab.x * zoom;
  const top = drag.pointer.y - drag.grab.y * zoom;
  return (
    <div
      className={drag.isOverTrash ? 'rbs-ghost is-over-trash' : 'rbs-ghost'}
      style={{ transform: `translate(${left}px, ${top}px) scale(${zoom})` }}
      aria-hidden="true"
      data-testid="drag-ghost"
    >
      {drag.chunk.boxes.map((box) => (
        <BlockPicture key={box.id} box={box} />
      ))}
    </div>
  );
}
