import type { BlockId } from '@rbs/plugin-api';
import { BlockView } from './block-view';
import type { BlockActions, BlockStatus } from './block-view';
import type { BlockBox, SlotBox, StackLayout } from './layout-types';

/** The part of the world that is drawn: the view with one screen of margin on every side (08 §15). */
export type DrawnArea = { left: number; top: number; right: number; bottom: number };

/** What every block in the workspace needs to know to draw its status. */
export type WorkspaceStatus = {
  running: ReadonlySet<BlockId>;
  failures: Record<BlockId, string>;
  misplaced: ReadonlySet<BlockId>;
  moving: ReadonlySet<BlockId>;
  isSlotTarget: (box: BlockBox, slot: SlotBox) => boolean;
  warningWords: (box: BlockBox) => string;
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

function statusOf(status: WorkspaceStatus, box: BlockBox): BlockStatus {
  return {
    isRunning: status.running.has(box.id),
    failure: status.failures[box.id],
    isMisplaced: status.misplaced.has(box.id),
    isMoving: status.moving.has(box.id),
    isSlotTarget: (slot) => status.isSlotTarget(box, slot),
  };
}

/** One stack as a group. Blocks outside the drawn area are skipped, but the group stays for screen readers (08 §15). */
export function StackView(props: {
  layout: StackLayout;
  area: DrawnArea | undefined;
  status: WorkspaceStatus;
  actions: BlockActions;
}) {
  const { layout, area, status, actions } = props;
  const topLabel = layout.boxes.find((box) => box.id === layout.top)?.label;
  return (
    <div
      role="group"
      aria-label={topLabel}
      className="rbs-stack"
      style={{ left: layout.x, top: layout.y }}
    >
      {layout.boxes
        .filter((box) => isDrawn(area, layout, box))
        .map((box) => (
          <BlockView
            key={box.id}
            box={box}
            status={statusOf(status, box)}
            actions={actions}
            warningWords={status.misplaced.has(box.id) ? status.warningWords(box) : ''}
          />
        ))}
    </div>
  );
}
