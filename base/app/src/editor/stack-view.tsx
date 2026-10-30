import { memo } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { useStackGroup } from '../access/access-hooks';
import { BlockPicture } from './block-parts';
import { BlockView } from './block-view';
import type { BlockActions, SlotTarget } from './block-view';
import type { BlockBox, StackLayout } from './layout-types';
import type { Camera } from './workspace-view';

/** The part of the world that is drawn: the view with one screen of margin on every side (08 §15). */
export type DrawnArea = { left: number; top: number; right: number; bottom: number };

/** The workspace's size on the page, in px. */
export type Size = { width: number; height: number };

// The drawn area grows out to whole steps of this many px, so a small pan or zoom redraws nothing (08 §15).
const AREA_STEP = 256;

function stepDown(value: number): number {
  return Math.floor(value / AREA_STEP) * AREA_STEP;
}

function stepUp(value: number): number {
  return Math.ceil(value / AREA_STEP) * AREA_STEP;
}

/** The drawn area for this camera and workspace size. Before the workspace is measured, everything is drawn, so nothing is ever missing. */
export function findDrawnArea(camera: Camera, size: Size): DrawnArea | undefined {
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

/** What every block in the workspace needs to know to draw its status. It changes only after an edit, a drag start or a new selection. */
export type WorkspaceStatus = {
  failures: Record<BlockId, string>;
  // Each collapsed block that hides a failed block, with that failure's words (08 §12).
  hiddenFailures: Record<BlockId, string>;
  misplaced: ReadonlySet<BlockId>;
  moving: ReadonlySet<BlockId>;
  selected: ReadonlySet<BlockId>;
  warningWords: (box: BlockBox) => string;
  expandWords: string;
};

type StackViewProps = {
  layout: StackLayout;
  area: DrawnArea | undefined;
  status: WorkspaceStatus;
  actions: BlockActions;
  // The blocks of this stack that are running now, and the slot here that a drop would fill.
  running: ReadonlySet<BlockId>;
  slotTarget: SlotTarget | undefined;
};

function isDrawn(area: DrawnArea | undefined, stack: StackLayout, box: BlockBox): boolean {
  if (area === undefined) return true;
  const left = stack.x + box.x;
  const top = stack.y + box.y;
  return (
    left < area.right &&
    left + box.width > area.left &&
    top < area.bottom &&
    top + box.height > area.top
  );
}

function isSameArea(first: DrawnArea | undefined, second: DrawnArea | undefined): boolean {
  if (first === undefined || second === undefined) return first === second;
  return (
    first.left === second.left &&
    first.top === second.top &&
    first.right === second.right &&
    first.bottom === second.bottom
  );
}

// A stack is drawn again only when something it shows changed, so a pan or a glow skips the others (08 §15).
function isSameStack(before: StackViewProps, after: StackViewProps): boolean {
  return (
    before.layout === after.layout &&
    isSameArea(before.area, after.area) &&
    before.status === after.status &&
    before.actions === after.actions &&
    before.running === after.running &&
    before.slotTarget === after.slotTarget
  );
}

/** One stack as a group. Blocks outside the drawn area are skipped, but the group stays for screen readers (08 §15). */
export const StackView = memo(function StackView(props: StackViewProps) {
  const { layout, area, status, actions, running, slotTarget } = props;
  return (
    <div
      {...useStackGroup(layout.top)}
      className="rbs-stack"
      style={{ left: layout.x, top: layout.y }}
    >
      {layout.boxes
        .filter((box) => isDrawn(area, layout, box))
        .map((box) =>
          // The dragged blocks show faded where they would drop, as a picture: they are not there yet (08 §6.3).
          status.moving.has(box.id) ? (
            <BlockPicture key={box.id} box={box} isPreview />
          ) : (
            <BlockView
              key={box.id}
              box={box}
              stackPlace={layout}
              isRunning={running.has(box.id)}
              failure={status.failures[box.id]}
              hiddenFailure={status.hiddenFailures[box.id]}
              isMisplaced={status.misplaced.has(box.id)}
              isSelected={status.selected.has(box.id)}
              slotTarget={slotTarget?.block === box.id ? slotTarget : undefined}
              actions={actions}
              warningWords={status.misplaced.has(box.id) ? status.warningWords(box) : ''}
              expandWords={status.expandWords}
            />
          ),
        )}
    </div>
  );
}, isSameStack);
