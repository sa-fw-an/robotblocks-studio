import { Fragment, memo, useCallback, useId, useRef } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { NOTCH_DEPTH } from '@rbs/plugin-api';
import { useBlockKeyboard } from '../access/access-hooks';
import type { BlockLook } from '../block-looks';
import { useGlide } from './block-glide';
import {
  BlockWords,
  HiddenCountWords,
  HiddenFailureBadge,
  LoopedBadge,
  SlotName,
  SlotSpot,
  WarningBadge,
  hiddenCountPlace,
  outlineStyle,
} from './block-parts';
import { uiColorVariable } from '../themes/theme';
import { fillWords } from '../window/language-files';
import type { Spot } from '../spots';
import type { BlockBox, SlotBox } from './layout-types';

/** A slot spot that a drop would fill now. */
export type SlotTarget = Extract<Spot, { kind: 'slot' }>;

/** What a block shows about the run, the drag and the selection, beside its own looks. */
type BlockStatus = {
  isRunning: boolean;
  failure: string | undefined;
  // What can put the failure right, beside its words.
  failureButton: ReactNode;
  // On a collapsed block: the words of a failure in a block it hides.
  hiddenFailure: string | undefined;
  isMisplaced: boolean;
  isSelected: boolean;
  // Set only on the block that plays again and again.
  loopedWords: string | undefined;
  // Set only on the block that holds the target slot.
  slotTarget: SlotTarget | undefined;
};

/** What a block does when it is pressed, right-clicked, or one of its slots or badges is tapped. */
export type BlockActions = {
  onPress: (box: BlockBox, event: ReactPointerEvent) => void;
  onMenu: (box: BlockBox, at: { x: number; y: number }) => void;
  // A click on a value box: from a key or a screen reader (`isFromKey`), or the click after a press.
  onSlotClick: (box: BlockBox, slot: SlotBox, isFromKey: boolean) => void;
  // A press on a typed value: a tap opens its picker, a drag pulls the value out.
  onValuePress: (box: BlockBox, slot: SlotBox, event: ReactPointerEvent) => void;
  onWarningTap: (box: BlockBox) => void;
  onHiddenCountTap: (box: BlockBox) => void;
};

function blockClass(status: BlockStatus, look: BlockLook | undefined): string {
  const classes = ['rbs-block'];
  if (look === undefined) classes.push('is-placeholder');
  if (status.failure !== undefined) classes.push('is-failed');
  if (status.isSelected) classes.push('is-selected');
  return classes.join(' ');
}

// The outline's colours are set on the path itself, so a failed block's error colour is set there too.
function blockOutlineStyle(props: BlockViewProps): CSSProperties {
  const style = outlineStyle(props.box.look, props.isRunning);
  if (props.failure === undefined) return style;
  return { ...style, stroke: `var(${uiColorVariable('error')})` };
}

// The red error shows in a speech bubble beside the block, with the plugin's words.
// It is no live region: the one announcer says it once, and the block's description repeats it.
function FailureBubble(props: { id: string; view: BlockViewProps }) {
  const { box, failure, failureButton } = props.view;
  if (failure === undefined) return null;
  return (
    <span className="rbs-failure" style={{ left: box.width }}>
      <span id={props.id}>{failure}</span>
      {failureButton}
    </span>
  );
}

// A screen reader says the block's error and warning after its name.
function describedBy(id: string, props: BlockViewProps): string | undefined {
  const ids = [];
  if (props.failure !== undefined) ids.push(`${id}-failure`);
  if (props.hiddenFailure !== undefined) ids.push(`${id}-hidden-failure`);
  if (props.isMisplaced) ids.push(`${id}-warning`);
  if (props.loopedWords !== undefined) ids.push(`${id}-looped`);
  return ids.length === 0 ? undefined : ids.join(' ');
}

function isTargetSlot(target: SlotTarget | undefined, slot: SlotBox): boolean {
  return target?.slot === slot.slot && target.index === slot.index;
}

function Slots(props: { box: BlockBox; target: SlotTarget | undefined; actions: BlockActions }) {
  const { box, target, actions } = props;
  return box.slots.map((slot) => (
    <Fragment key={`${slot.slot} ${slot.index ?? ''}`}>
      {/* A space between values, so the words a reader finds are "box 1", as the block's name says (WCAG 2.5.3). */}{' '}
      <SlotName box={box} slot={slot} />
      <SlotSpot box={box} slot={slot} isTarget={isTargetSlot(target, slot)} actions={actions} />
    </Fragment>
  ));
}

// A tap on the "…3" badge expands the block. Out of the Tab order: the keyboard's C key does the same.
function HiddenCount(props: { box: BlockBox; words: string; actions: BlockActions }) {
  const { box, actions } = props;
  if (box.hidden === undefined) return null;
  return (
    <button
      type="button"
      tabIndex={-1}
      className="rbs-hidden-count"
      style={hiddenCountPlace(box)}
      aria-label={fillWords(props.words, { hidden: box.hidden.words })}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onClick={() => {
        actions.onHiddenCountTap(box);
      }}
    >
      <HiddenCountWords box={box} />
    </button>
  );
}

type BlockViewProps = BlockStatus & {
  box: BlockBox;
  // Where the block's stack is in the world, so the block knows when it moved.
  stackPlace: { x: number; y: number };
  actions: BlockActions;
  warningWords: string;
  expandWords: string;
};

// The block's tree-item props for the keyboard, and its element for the glide when it moves.
function useBlockElement(box: BlockBox, stackPlace: { x: number; y: number }) {
  const element = useRef<HTMLDivElement>(null);
  const keyboard = useBlockKeyboard(box.id);
  const keyboardRef = keyboard.ref;
  const ref = useCallback(
    (found: HTMLDivElement | null) => {
      keyboardRef(found);
      element.current = found;
    },
    [keyboardRef],
  );
  useGlide(element, box.id, { x: stackPlace.x + box.x, y: stackPlace.y + box.y });
  return { ...keyboard, ref };
}

// Drawn again only when one of its props changes, so a glow redraws just the glowing blocks.
/** One block: a real page element holding its SVG outline, its words and its slots. It is a tree item for the keyboard. */
export const BlockView = memo(function BlockView(props: BlockViewProps) {
  const { box, actions } = props;
  const id = useId();
  return (
    <div
      {...useBlockElement(box, props.stackPlace)}
      aria-selected={props.isSelected}
      aria-describedby={describedBy(id, props)}
      data-block={box.id}
      className={blockClass(props, box.look)}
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
        <path d={box.outline} style={blockOutlineStyle(props)} />
      </svg>
      <BlockWords box={box} />
      <Slots box={box} target={props.slotTarget} actions={actions} />
      <HiddenCount box={box} words={props.expandWords} actions={actions} />
      <HiddenFailureBadge id={`${id}-hidden-failure`} box={box} words={props.hiddenFailure} />
      {props.isMisplaced ? (
        <WarningBadge id={`${id}-warning`} box={box} words={props.warningWords} actions={actions} />
      ) : null}
      <LoopedBadge id={`${id}-looped`} words={props.loopedWords} />
      <FailureBubble id={`${id}-failure`} view={props} />
    </div>
  );
});
