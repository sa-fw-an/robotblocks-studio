import { useCallback } from 'react';
import type { PointerEvent } from 'react';
import { isRightToLeft, keyAsLeftToRight } from '../reading-direction';
import { ARROW_MOVES, ARROW_STEP } from '../window/arrow-steps';
import type { CardPlace } from '../window/card-place';
import { measureArea, useCardMoves } from '../window/use-card-moves';
import type { FitCard, KeyMove, PlaceChange } from '../window/use-card-moves';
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

// From its first move or resize on, a window keeps the height it has now.
function withHeight(place: CardPlace, frame: HTMLElement | null): CardPlace {
  return { ...place, height: place.height ?? frame?.offsetHeight ?? 0 };
}

// Alt and arrow keys move the window; Alt, Shift and arrow keys resize it.
const placeAfterToolKey: KeyMove = (start, event) => {
  const move = ARROW_MOVES[keyAsLeftToRight(event)];
  if (!event.altKey || move === undefined) return undefined;
  const change = event.shiftKey ? resizeWindow : moveWindow;
  return change(start, move.x * ARROW_STEP, move.y * ARROW_STEP);
};

function useFitTool(smallest: Size): FitCard<ToolPlace> {
  const { width, height } = smallest;
  return useCallback(
    (frame: HTMLElement, place: CardPlace) =>
      keepInside(place, measureArea(frame), { width, height }),
    [width, height],
  );
}

/** Moves and resizes a floating tool window by pointer and by keys, keeping it inside the window. */
export function useToolMoves(parts: MoveParts) {
  const moves = useCardMoves({
    card: parts.frame,
    place: parts.place,
    fit: useFitTool(parts.smallest),
    remember: parts.remember,
    placeAfterKey: (start, event) => placeAfterToolKey(withHeight(start, parts.frame), event),
  });

  // Right to left, a place counts from the right edge, so a pointer moving right moves along less.
  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    const sign = isRightToLeft(event.currentTarget) ? -1 : 1;
    const { height } = withHeight(moves.shownPlace ?? parts.place, parts.frame);
    moves.followPointer(event, (start, moveX, moveY) =>
      change({ ...start, height }, sign * moveX, moveY),
    );
  }

  return { shownPlace: moves.shownPlace ?? parts.place, moveByKey: moves.moveByKey, followPointer };
}
