import type { BlockId } from '@rbs/plugin-api';
import { useEffect, useEffectEvent, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { scrollStep } from '../drag-scroll';
import { gapAt } from '../layout';
import type { Span } from '../layout';
import { findBox, lastGap } from '../read-rows';
import { moveInFront } from './box-actions';
import type { Timeline } from './use-timeline';

// Less movement than this is a press, as for the blocks in the editor.
const MOUSE_SLACK = 4;
const TOUCH_SLACK = 8;

/** A box on its way. Its place follows the pointer; nothing in the project changes until it is let go. */
export type BoxDrag = {
  id: BlockId;
  pointerId: number;
  startX: number;
  // Where the timeline was scrolled to as the drag began.
  startScroll: number;
  pointerX: number;
  slack: number;
  isMoving: boolean;
};

/** Where a dragged box would land: the gap, and the box it would stand in front of. */
export type Landing = { start: BlockId; at: number; before: BlockId | undefined };

type DragParts = {
  timeline: Timeline;
  scroller: RefObject<HTMLElement | null>;
  pixelsPerSecond: number;
};

function secondsAt(scroller: HTMLElement, pointerX: number, pixelsPerSecond: number): number {
  const fromLeft = pointerX - scroller.getBoundingClientRect().left;
  return (fromLeft + scroller.scrollLeft) / pixelsPerSecond;
}

function gapStart(spans: readonly Span[], gap: number): number {
  const span = spans[gap];
  if (span !== undefined) return span.at;
  const last = spans.at(-1);
  return last === undefined ? 0 : last.at + last.seconds;
}

function landingOf(parts: DragParts, drag: BoxDrag | undefined): Landing | undefined {
  const { timeline, scroller, pixelsPerSecond } = parts;
  const found = findBox(timeline.rows, drag?.id);
  if (drag?.isMoving !== true || found === undefined || scroller.current === null) return undefined;
  const spans = timeline.spans[timeline.rows.indexOf(found.row)] ?? [];
  const seconds = secondsAt(scroller.current, drag.pointerX, pixelsPerSecond);
  const gap = Math.min(gapAt(spans, seconds), lastGap(found.row));
  return { start: found.row.start, at: gapStart(spans, gap), before: spans[gap]?.box.id };
}

type Listeners = {
  move: (event: PointerEvent) => void;
  drop: (event: PointerEvent) => void;
  cancel: () => void;
  scroll: () => void;
};

// The page hears the drag, as the pointer may leave the box. Escape is taken first, or it would close the window too.
function listenToDrag({ move, drop, cancel, scroll }: Listeners): () => void {
  const pressKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    cancel();
  };
  let frame = 0;
  const showFrame = () => {
    scroll();
    frame = requestAnimationFrame(showFrame);
  };
  frame = requestAnimationFrame(showFrame);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', pressKey, { capture: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', drop);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', pressKey, { capture: true });
  };
}

function beginDrag(event: ReactPointerEvent, id: BlockId, startScroll: number): BoxDrag {
  return {
    ...{ id, pointerId: event.pointerId, startScroll, isMoving: false },
    ...{ startX: event.clientX, pointerX: event.clientX },
    slack: event.pointerType === 'touch' ? TOUCH_SLACK : MOUSE_SLACK,
  };
}

function moveOn(drag: BoxDrag, pointerX: number): BoxDrag {
  const isMoving = drag.isMoving || Math.abs(pointerX - drag.startX) >= drag.slack;
  return { ...drag, pointerX, isMoving };
}

// Scrolls near an edge, and says whether it did.
function scrollNearEdge(element: HTMLElement, pointerX: number): boolean {
  const before = element.scrollLeft;
  element.scrollLeft += scrollStep(element.getBoundingClientRect(), pointerX);
  return element.scrollLeft !== before;
}

/** Moves a box with a mouse, a pen or a finger. The timeline scrolls while the pointer is near its edge. */
export function useBoxDrag(parts: DragParts) {
  const { timeline, scroller } = parts;
  const [drag, setDrag] = useState<BoxDrag>();
  const landing = landingOf(parts, drag);
  const isOn = drag !== undefined;
  const cancel = () => {
    setDrag(undefined);
  };
  const move = useEffectEvent((event: PointerEvent) => {
    if (event.pointerId === drag?.pointerId) setDrag(moveOn(drag, event.clientX));
  });
  const drop = useEffectEvent((event: PointerEvent) => {
    if (event.pointerId !== drag?.pointerId) return;
    cancel();
    if (landing !== undefined) moveInFront(timeline, drag.id, landing.before);
  });
  const scroll = useEffectEvent(() => {
    if (drag?.isMoving !== true || scroller.current === null) return;
    // The pointer rests while the boxes under it move, so a new state finds the landing again.
    if (scrollNearEdge(scroller.current, drag.pointerX)) setDrag({ ...drag });
  });
  useEffect(() => (isOn ? listenToDrag({ move, drop, cancel, scroll }) : undefined), [isOn]);
  const scrolledTo = scroller.current?.scrollLeft ?? 0;
  const start = (event: ReactPointerEvent, id: BlockId) => {
    if (event.button !== 0 || !event.isPrimary) return;
    setDrag(beginDrag(event, id, scroller.current?.scrollLeft ?? 0));
  };
  if (drag?.isMoving !== true) return { start, landing, moving: undefined };
  const movedBy = drag.pointerX - drag.startX + scrolledTo - drag.startScroll;
  return { start, landing, moving: { id: drag.id, movedBy } };
}
