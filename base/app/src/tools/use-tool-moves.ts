import { useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { isRightToLeft, keyAsLeftToRight } from '../reading-direction';
import { ARROW_MOVES, ARROW_STEP } from '../window/arrow-steps';
import { followDrag } from '../window/follow-drag';
import { keepInside } from './tool-place';
import type { Size, ToolPlace } from './tool-place';

/** How a drag changes the place it started from, given how far the pointer moved along and down. */
export type PlaceChange = (start: ToolPlace, along: number, down: number) => ToolPlace;

export const moveWindow: PlaceChange = (start, along, down) => ({
  ...start,
  x: start.x + along,
  y: start.y + down,
});

export const resizeWindow: PlaceChange = (start, along, down) => ({
  ...start,
  width: start.width + along,
  height: start.height + down,
});

type MoveParts = {
  frame: HTMLElement | null;
  place: ToolPlace;
  smallest: Size;
  remember: (place: ToolPlace) => void;
};

function measureArea(frame: HTMLElement): Size {
  const area = frame.parentElement;
  return { width: area?.clientWidth ?? 0, height: area?.clientHeight ?? 0 };
}

// Right to left, a place counts from the right edge, so a pointer moving right moves along less (09 §9.5).
function along(frame: HTMLElement, moveX: number): number {
  return isRightToLeft(frame) ? -moveX : moveX;
}

// Alt and arrow keys move the window; Alt, Shift and arrow keys resize it (09 §6.3).
function placeAfterKey(start: ToolPlace, event: KeyboardEvent): ToolPlace | undefined {
  const move = ARROW_MOVES[keyAsLeftToRight(event)];
  if (!event.altKey || move === undefined) return undefined;
  const change = event.shiftKey ? resizeWindow : moveWindow;
  return change(start, move.x * ARROW_STEP, move.y * ARROW_STEP);
}

// When the window gets smaller, the tool window is pushed back inside; the remembered place stays (09 §6.2).
function useKeepInside(parts: MoveParts, setLivePlace: (place: ToolPlace | undefined) => void) {
  const { frame, place, smallest } = parts;
  useEffect(() => {
    const area = frame?.parentElement;
    if (frame === null || area === null || area === undefined) return;
    const observer = new ResizeObserver(() => {
      // An area with no size is not laid out yet, so there is nothing to fit inside.
      if (area.clientWidth === 0) return;
      setLivePlace(keepInside(place, measureArea(frame), smallest));
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [frame, place, smallest, setLivePlace]);
}

/** Moves and resizes a floating tool window by pointer and by keys, keeping it inside the window (09 §6.2, §6.3). */
export function useToolMoves(parts: MoveParts) {
  const { frame, smallest, remember } = parts;
  // Differs from the remembered place during a drag, or while the window is too small for it.
  const [livePlace, setLivePlace] = useState<ToolPlace | undefined>(undefined);
  useKeepInside(parts, setLivePlace);
  const shownPlace = livePlace ?? parts.place;

  function moveByKey(event: KeyboardEvent): void {
    const next = placeAfterKey(shownPlace, event);
    if (frame === null || next === undefined) return;
    event.preventDefault();
    setLivePlace(undefined);
    remember(keepInside(next, measureArea(frame), smallest));
  }

  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    if (frame === null || event.button !== 0) return;
    const start = shownPlace;
    let latest = start;
    followDrag(
      event,
      (moveX, moveY) => {
        latest = keepInside(
          change(start, along(frame, moveX), moveY),
          measureArea(frame),
          smallest,
        );
        setLivePlace(latest);
      },
      () => {
        setLivePlace(undefined);
        remember(latest);
      },
    );
  }

  return { shownPlace, moveByKey, followPointer };
}
