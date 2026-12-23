import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { isRightToLeft } from '../reading-direction';
import { ARROW_MOVES, ARROW_STEP } from './arrow-steps';
import { measureArea } from './card-place';
import type { CardPlace, PlaceChange } from './card-place';
import { followDrag } from './follow-drag';
import { cornerAfterArrow, keepInside, nearestCorner } from './stage-card-place';
import type { StageCardMemory, StageCorner } from './stage-card-place';

// The glide into a corner after a drop: calm, no bounce. Matches --rbs-motion-normal and --rbs-ease-out.
const GLIDE_MS = 200;
const GLIDE_EASE = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

type StageMoveParts = {
  card: HTMLElement | null;
  memory: StageCardMemory;
  remember: (next: StageCardMemory) => void;
  ratio: number;
};

type Point = { x: number; y: number };

// Where the card is now, measured in the page.
function measurePlace(card: HTMLElement): CardPlace {
  return { x: card.offsetLeft, y: card.offsetTop, width: card.offsetWidth };
}

// The window slides from where it was let go into its corner. With less motion asked for it just lands there.
function glide(card: HTMLElement, from: Point): void {
  if (window.matchMedia(REDUCED_MOTION).matches) return;
  const along = from.x - card.offsetLeft;
  const down = from.y - card.offsetTop;
  if (along === 0 && down === 0) return;
  card.animate([{ translate: `${along}px ${down}px` }, { translate: '0 0' }], {
    duration: GLIDE_MS,
    easing: GLIDE_EASE,
  });
}

// The card's height follows its width, because the stage keeps its aspect ratio.
function useStageFit(ratio: number) {
  return useCallback(
    (card: HTMLElement, place: CardPlace) => {
      const headerHeight = card.offsetHeight - card.offsetWidth / ratio;
      return keepInside(place, measureArea(card), { headerHeight, ratio });
    },
    [ratio],
  );
}

/** The corner the window is in: the remembered one, or the top corner at the end of the reading direction. */
function cornerOf(memory: StageCardMemory, card: HTMLElement | null): StageCorner {
  return memory.corner ?? (isRightToLeft(card) ? 'top-left' : 'top-right');
}

// After a drop or a key, the window glides from where it was into its new corner once it is drawn there.
function useGlide(card: HTMLElement | null, isDragging: boolean): (from: Point) => void {
  const glideFrom = useRef<Point | undefined>(undefined);
  useLayoutEffect(() => {
    const from = glideFrom.current;
    if (card === null || from === undefined || isDragging) return;
    glideFrom.current = undefined;
    glide(card, from);
  });
  return (from) => {
    glideFrom.current = from;
  };
}

type Fit = ReturnType<typeof useStageFit>;

// The grip faces the workspace, so on a window in a right corner, dragging it left makes the window wider.
function useStageResize({ card, memory, remember }: StageMoveParts, corner: StageCorner, fit: Fit) {
  const [liveWidth, setLiveWidth] = useState<number | undefined>(undefined);
  function followResize(event: PointerEvent<HTMLElement>): void {
    if (card === null || event.button !== 0) return;
    const start = card.offsetWidth;
    const sign = corner.endsWith('right') ? -1 : 1;
    let latest = start;
    const move = (moveX: number) => {
      latest = fit(card, { x: 0, y: 0, width: start + sign * moveX }).width;
      setLiveWidth(latest);
    };
    followDrag(event, move, () => {
      setLiveWidth(undefined);
      remember({ ...memory, width: latest });
    });
  }
  return { width: liveWidth ?? memory.width, followResize };
}

/** Moves the stage window by pointer and keys. Let go, it snaps to the nearest corner. Its grip, on the side
    facing the workspace, changes its width. */
export function useStageMoves(parts: StageMoveParts) {
  const { card, memory, remember } = parts;
  // Set only during a drag: where the window follows the pointer.
  const [livePlace, setLivePlace] = useState<CardPlace | undefined>(undefined);
  const fit = useStageFit(parts.ratio);
  const corner = cornerOf(memory, card);
  const glideFrom = useGlide(card, livePlace !== undefined);
  const resize = useStageResize(parts, corner, fit);

  function goToCorner(from: Point, next: StageCorner): void {
    glideFrom(from);
    remember({ ...memory, corner: next });
  }

  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    if (card === null || event.button !== 0) return;
    const start = measurePlace(card);
    let latest = start;
    const move = (moveX: number, moveY: number) => {
      latest = fit(card, change(start, moveX, moveY));
      setLivePlace(latest);
    };
    followDrag(event, move, () => {
      setLivePlace(undefined);
      const area = measureArea(card);
      goToCorner(latest, nearestCorner({ ...latest, height: card.offsetHeight }, area));
    });
  }

  // Arrow keys on the title move the window to the next corner; Shift and arrow keys change its width.
  function moveByKey(event: KeyboardEvent): void {
    const move = ARROW_MOVES[event.key];
    if (card === null || move === undefined || event.target !== event.currentTarget) return;
    event.preventDefault();
    if (event.shiftKey) {
      const wider = card.offsetWidth + (move.x + move.y) * ARROW_STEP;
      remember({ ...memory, width: fit(card, { x: 0, y: 0, width: wider }).width });
    } else {
      goToCorner(measurePlace(card), cornerAfterArrow(corner, move));
    }
  }

  return { corner, livePlace, ...resize, followPointer, moveByKey };
}

/** The stage window's moves, as its header and grip use them. */
export type StageMoves = ReturnType<typeof useStageMoves>;
