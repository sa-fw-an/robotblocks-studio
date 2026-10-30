import { readMilliseconds } from './block-glide';
import type { BlockEditor } from './block-editor';
import type { Camera } from './workspace-view';

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

function between(from: Camera, to: Camera, share: number): Camera {
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    zoom: from.zoom + (to.zoom - from.zoom) * share,
  };
}

/** Moves the view calmly to `target`, then calls `whenDone`. The time is a theme variable: 0 under reduced motion,
 * so the view jumps (08 §14). A pan or zoom by the user stops the glide where it is. */
export function glideCamera(editor: BlockEditor, target: Camera, whenDone: () => void): void {
  const workspace = editor.elements.workspace;
  const duration =
    workspace === null ? 0 : readMilliseconds(getComputedStyle(workspace), '--rbs-motion-pan');
  const from = editor.workspace.getState().camera;
  if (!(duration > 0)) {
    editor.workspace.setState({ camera: target });
    whenDone();
    return;
  }
  const start = performance.now();
  let shown = from;
  function step(now: number): void {
    if (editor.workspace.getState().camera !== shown) {
      whenDone();
      return;
    }
    const progress = Math.min(1, Math.max(0, (now - start) / duration));
    shown = between(from, target, easeOut(progress));
    editor.workspace.setState({ camera: shown });
    if (progress < 1) requestAnimationFrame(step);
    else whenDone();
  }
  requestAnimationFrame(step);
}
