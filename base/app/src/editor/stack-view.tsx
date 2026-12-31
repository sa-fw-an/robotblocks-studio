import { memo } from 'react';
import type { ReactNode } from 'react';
import { ownField } from '@rbs/plugin-api';
import type { BlockId } from '@rbs/plugin-api';
import { useStackGroup } from '../access/access-hooks';
import { overlaps, worldArea } from './area';
import type { Area } from './area';
import { BlockPicture } from './block-parts';
import { BlockView } from './block-view';
import type { BlockActions, SlotTarget } from './block-view';
import type { BlockBox, StackLayout } from './layout-types';
import type { Size } from './workspace-size';
import type { Camera } from './workspace-view';

// The drawn area grows out to whole steps of this many px, so a small pan or zoom redraws nothing.
const AREA_STEP = 256;

function stepDown(value: number): number {
  return Math.floor(value / AREA_STEP) * AREA_STEP;
}

function stepUp(value: number): number {
  return Math.ceil(value / AREA_STEP) * AREA_STEP;
}

/** The part of the world that is drawn: the view with one screen of margin on every side.
 * Before the workspace is measured, everything is drawn, so nothing is ever missing. */
export function findDrawnArea(camera: Camera, size: Size): Area | undefined {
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
  // The Turn on button for a failed block whose plugin is off.
  turnOnButton: (box: BlockBox) => ReactNode;
  // Each collapsed block that hides a failed block, with that failure's words.
  hiddenFailures: Record<BlockId, string>;
  misplaced: ReadonlySet<BlockId>;
  moving: ReadonlySet<BlockId>;
  selected: ReadonlySet<BlockId>;
  warningWords: (box: BlockBox) => string;
  expandWords: string;
  loopedBlock: BlockId | undefined;
  loopedWords: string;
};

type StackViewProps = {
  layout: StackLayout;
  area: Area | undefined;
  status: WorkspaceStatus;
  actions: BlockActions;
  // The blocks of this stack that are running now, and the slot here that a drop would fill.
  running: ReadonlySet<BlockId>;
  slotTarget: SlotTarget | undefined;
};

/** True when a block's box is in the drawn area. */
export function isDrawn(area: Area | undefined, stack: StackLayout, box: BlockBox): boolean {
  return area === undefined || overlaps(worldArea(stack, box), area);
}

function isSameArea(first: Area | undefined, second: Area | undefined): boolean {
  if (first === undefined || second === undefined) return first === second;
  return (
    first.left === second.left &&
    first.top === second.top &&
    first.right === second.right &&
    first.bottom === second.bottom
  );
}

function hasSameBlocks(first: ReadonlySet<BlockId>, second: ReadonlySet<BlockId>): boolean {
  return first.size === second.size && [...first].every((id) => second.has(id));
}

// A stack is drawn again only when something it shows changed, so a pan or a glow skips the others.
function isSameStack(before: StackViewProps, after: StackViewProps): boolean {
  return (
    before.layout === after.layout &&
    isSameArea(before.area, after.area) &&
    before.status === after.status &&
    before.actions === after.actions &&
    hasSameBlocks(before.running, after.running) &&
    before.slotTarget === after.slotTarget
  );
}

/** One stack as a group. Blocks outside the drawn area are skipped, but the group stays for screen readers. */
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
        .map((box) => {
          const failure = ownField(status.failures, box.id);
          // The dragged blocks show faded where they would drop, as a picture: they are not there yet.
          return status.moving.has(box.id) ? (
            <BlockPicture key={box.id} box={box} isPreview />
          ) : (
            <BlockView
              key={box.id}
              box={box}
              stackPlace={layout}
              isRunning={running.has(box.id)}
              failure={failure}
              failureButton={failure && status.turnOnButton(box)}
              hiddenFailure={ownField(status.hiddenFailures, box.id)}
              isMisplaced={status.misplaced.has(box.id)}
              isSelected={status.selected.has(box.id)}
              loopedWords={status.loopedBlock === box.id ? status.loopedWords : undefined}
              slotTarget={slotTarget?.block === box.id ? slotTarget : undefined}
              actions={actions}
              warningWords={status.misplaced.has(box.id) ? status.warningWords(box) : ''}
              expandWords={status.expandWords}
            />
          );
        })}
    </div>
  );
}, isSameStack);
