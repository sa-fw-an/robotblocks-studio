import { Fragment, useId } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useBlockKeyboard } from '../access/access-hooks';
import { BlockWords, SlotName, SlotSpot, WarningBadge, outlineStyle } from './block-parts';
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

function blockClass(status: BlockStatus): string {
  const classes = ['rbs-block'];
  if (status.failure !== undefined) classes.push('is-failed');
  if (status.isMoving) classes.push('is-moving');
  return classes.join(' ');
}

// The red error shows in a speech bubble beside the block, with the plugin's kid-friendly words (08 §12).
// It is no live region: the one announcer says it once (09 §13.1), and the block's description repeats it.
function FailureBubble(props: { id: string; box: BlockBox; failure: string | undefined }) {
  if (props.failure === undefined) return null;
  return (
    <span id={props.id} className="rbs-failure" style={{ left: props.box.bodyWidth }}>
      {props.failure}
    </span>
  );
}

// A screen reader says the block's error and warning after its name (08 §14).
function describedBy(id: string, status: BlockStatus): string | undefined {
  const ids = [];
  if (status.failure !== undefined) ids.push(`${id}-failure`);
  if (status.isMisplaced) ids.push(`${id}-warning`);
  return ids.length === 0 ? undefined : ids.join(' ');
}

function Slots(props: { box: BlockBox; status: BlockStatus; actions: BlockActions }) {
  const { box, status, actions } = props;
  return box.slots.map((slot) => (
    <Fragment key={`${slot.slot} ${slot.index ?? ''}`}>
      {/* A space between values, so the words a reader finds are "box 1", as the block's name says (WCAG 2.5.3). */}{' '}
      <SlotName box={box} slot={slot} />
      <SlotSpot box={box} slot={slot} isTarget={status.isSlotTarget(slot)} actions={actions} />
    </Fragment>
  ));
}

type BlockViewProps = {
  box: BlockBox;
  status: BlockStatus;
  actions: BlockActions;
  warningWords: string;
};

/** One block: a real page element holding its SVG outline, its words and its slots (08 §4.1). It is a tree item for the keyboard (08 §14). */
export function BlockView(props: BlockViewProps) {
  const { box, status, actions } = props;
  const id = useId();
  return (
    <div
      {...useBlockKeyboard(box.id)}
      aria-describedby={describedBy(id, status)}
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
        <WarningBadge id={`${id}-warning`} box={box} words={props.warningWords} actions={actions} />
      ) : null}
      <FailureBubble id={`${id}-failure`} box={box} failure={status.failure} />
    </div>
  );
}
