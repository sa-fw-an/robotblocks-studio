import { Fragment } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BlockWords, SlotName, ValueBox, WarningBadge, outlineStyle } from './block-parts';
import { NOTCH_DEPTH } from './geometry';
import type { BlockBox, SlotBox } from './layout-types';

/** What a block shows about the run and the drag, beside its own looks (08 §6.3, §12). */
export type BlockStatus = {
  isRunning: boolean;
  failure: string | undefined;
  isMisplaced: boolean;
  isMoving: boolean;
  isSlotTarget: (slot: SlotBox) => boolean;
};

/** What a block does when it is pressed, right-clicked, or one of its slots or badges is tapped. */
export type BlockActions = {
  onPress: (box: BlockBox, event: ReactPointerEvent) => void;
  onMenu: (box: BlockBox, at: { x: number; y: number }) => void;
  onSlotTap: (box: BlockBox, slot: SlotBox) => void;
  onWarningTap: (box: BlockBox) => void;
};

// The label with its values, like "repeat 4" (08 §14).
function blockName(box: BlockBox): string {
  return [box.label, ...box.slots.map((slot) => slot.fullText)].join(' ').trim();
}

function blockClass(status: BlockStatus): string {
  const classes = ['rbs-block'];
  if (status.failure !== undefined) classes.push('is-failed');
  if (status.isMoving) classes.push('is-moving');
  return classes.join(' ');
}

// The red error shows in a speech bubble beside the block, with the plugin's kid-friendly words (08 §12).
function FailureBubble(props: { box: BlockBox; failure: string | undefined }) {
  if (props.failure === undefined) return null;
  return (
    <span role="alert" className="rbs-failure" style={{ left: props.box.bodyWidth }}>
      {props.failure}
    </span>
  );
}

function Slots(props: { box: BlockBox; status: BlockStatus; actions: BlockActions }) {
  const { box, status, actions } = props;
  return box.slots.map((slot) => (
    <Fragment key={`${slot.slot} ${slot.index ?? ''}`}>
      <SlotName box={box} slot={slot} />
      <ValueBox box={box} slot={slot} isTarget={status.isSlotTarget(slot)} actions={actions} />
    </Fragment>
  ));
}

type BlockViewProps = {
  box: BlockBox;
  status: BlockStatus;
  actions: BlockActions;
  warningWords: string;
};

/** One block: a real page element holding its SVG outline, its words and its slots (08 §4.1). */
export function BlockView(props: BlockViewProps) {
  const { box, status, actions } = props;
  return (
    <div
      role="treeitem"
      aria-level={box.depth}
      aria-label={blockName(box)}
      aria-selected={false}
      data-block={box.id}
      className={blockClass(status)}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
      onPointerDown={(event) => {
        actions.onPress(box, event);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        actions.onMenu(box, { x: event.clientX, y: event.clientY });
      }}
    >
      <svg
        className="rbs-outline"
        width={box.bodyWidth}
        height={box.height + NOTCH_DEPTH}
        aria-hidden="true"
      >
        <path d={box.outline} style={outlineStyle(box.look, status.isRunning)} />
      </svg>
      <BlockWords box={box} />
      <Slots box={box} status={status} actions={actions} />
      {status.isMisplaced ? (
        <WarningBadge box={box} words={props.warningWords} actions={actions} />
      ) : null}
      <FailureBubble box={box} failure={status.failure} />
    </div>
  );
}
