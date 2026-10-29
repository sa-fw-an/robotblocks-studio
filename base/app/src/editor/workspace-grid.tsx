import type { CSSProperties } from 'react';
import { useStore } from 'zustand';
import type { BlockEditor } from './block-editor';
import type { Camera } from './workspace-view';

// The gap between the dots of the workspace's grid, in px at 100% zoom.
const GRID_GAP = 24;

/** Where the workspace's dot grid sits, so it moves and zooms with the blocks like paper under them. */
export function gridPlace(camera: Camera): CSSProperties {
  const gap = GRID_GAP * camera.zoom;
  return { backgroundSize: `${gap}px ${gap}px`, backgroundPosition: `${camera.x}px ${camera.y}px` };
}

/** The faint dot grid behind the blocks. It moves only when the view is scrolled or zoomed. */
export function WorkspaceGrid({ editor }: { editor: BlockEditor }) {
  const camera = useStore(editor.workspace, (state) => state.camera);
  return <div className="rbs-workspace-grid" aria-hidden="true" style={gridPlace(camera)} />;
}
