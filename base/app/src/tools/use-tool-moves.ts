import { useCallback, useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { isRightToLeft, keyAsLeftToRight } from '../reading-direction';
import { ARROW_MOVES, ARROW_STEP } from '../window/arrow-steps';
import { measureArea } from '../window/card-place';
import type { PlaceChange } from '../window/card-place';
import { followDrag } from '../window/follow-drag';
import { keepInside } from './tool-place';
import type { Size, ToolPlace } from './tool-place';

export const moveWindow: PlaceChange = (start, along, down) => ({
  ...start,
  x: start.x + along,
  y: start.y + down,
});

// useToolMoves gives a window its height before it is sized, so the 0 is never used.
export const resizeWindow: PlaceChange = (start, along, down) => ({
  ...start,
  width: start.width + along,
  height: (start.height ?? 0) + down,
});

type MoveParts = {
  frame: HTMLElement | null;
  place: ToolPlace;
  smallest: Size;
  remember: (place: ToolPlace) => void;
};

type FitTool = (frame: HTMLElement, place: ToolPlace) => ToolPlace;

// From its first move or resize on, a window keeps the height it has now.
function withHeight(place: ToolPlace, frame: HTMLElement): ToolPlace {
  return { ...place, height: place.height ?? frame.offsetHeight };
}

// Alt and arrow keys move the window; Alt, Shift and arrow keys resize it.
function placeAfterKey(start: ToolPlace, event: KeyboardEvent): ToolPlace | undefined {
  const move = ARROW_MOVES[keyAsLeftToRight(event)];
  if (!event.altKey || move === undefined) return undefined;
  const change = event.shiftKey ? resizeWindow : moveWindow;
  return change(start, move.x * ARROW_STEP, move.y * ARROW_STEP);
}

// The same function between draws, because a new one starts watching the workspace again.
function useFitTool(smallest: Size): FitTool {
  const { width, height } = smallest;
  return useCallback(
    (frame, place) => keepInside(place, measureArea(frame), { width, height }),
    [width, height],
  );
}

// When the workspace gets smaller, the window is pushed back inside it; the remembered place stays for later.
function useKeepInside(
  { frame, place }: MoveParts,
  fit: FitTool,
  setLivePlace: (place: ToolPlace) => void,
): void {
  useEffect(() => {
    const area = frame?.parentElement;
    if (frame === null || area === null || area === undefined) return;
    const observer = new ResizeObserver(() => {
      // A workspace with no size is not laid out yet, so there is nothing to fit inside.
      if (area.clientWidth === 0) return;
      setLivePlace(fit(frame, place));
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [frame, place, fit, setLivePlace]);
}

/** Moves and resizes a floating tool window by pointer and by keys, keeping it inside the window. */
export function useToolMoves(parts: MoveParts) {
  const { frame, remember } = parts;
  const fit = useFitTool(parts.smallest);
  // Differs from the remembered place during a drag, or while the workspace is too small for it.
  const [livePlace, setLivePlace] = useState<ToolPlace | undefined>(undefined);
  useKeepInside(parts, fit, setLivePlace);
  const shownPlace = livePlace ?? parts.place;

  function moveByKey(event: KeyboardEvent): void {
    if (frame === null) return;
    const next = placeAfterKey(withHeight(shownPlace, frame), event);
    if (next === undefined) return;
    event.preventDefault();
    setLivePlace(undefined);
    remember(fit(frame, next));
  }

  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    if (frame === null || event.button !== 0) return;
    // Right to left, a place counts from the right edge, so a pointer moving right moves along less.
    const sign = isRightToLeft(event.currentTarget) ? -1 : 1;
    const start = withHeight(shownPlace, frame);
    let latest = fit(frame, shownPlace);
    const move = (moveX: number, moveY: number) => {
      latest = fit(frame, change(start, sign * moveX, moveY));
      setLivePlace(latest);
    };
    followDrag(event, move, () => {
      setLivePlace(undefined);
      remember(latest);
    });
  }

  return { shownPlace, moveByKey, followPointer };
}
