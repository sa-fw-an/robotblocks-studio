import { useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { ARROW_MOVES, ARROW_STEP } from './arrow-steps';
import type { AreaSize, CardPlace } from './card-place';
import { followDrag } from './follow-drag';

/** Moves and sizes a place so the card fits inside its workspace. Each card has its own rules. */
export type FitCard<Place extends CardPlace = CardPlace> = (
  card: HTMLElement,
  place: CardPlace,
) => Place;

/** The place a key moves or sizes the card to, or undefined when the key is not a move. */
export type KeyMove = (start: CardPlace, event: KeyboardEvent) => CardPlace | undefined;

type CardMoveParts<Place extends CardPlace> = {
  card: HTMLElement | null;
  // The remembered place, or undefined while the card is in its starting corner.
  place: Place | undefined;
  // Keep it the same function between draws (useCallback): a new one starts watching the workspace again.
  fit: FitCard<Place>;
  remember: (place: Place) => void;
  // Leave it out for the card keys: arrow keys on the card itself.
  placeAfterKey?: KeyMove;
};

/** How a drag changes the place it started from, given how far the pointer moved. */
export type PlaceChange = (start: CardPlace, moveX: number, moveY: number) => CardPlace;

/** The size of the workspace a card sits in. */
export function measureArea(card: HTMLElement): AreaSize {
  const area = card.parentElement;
  return { width: area?.clientWidth ?? 0, height: area?.clientHeight ?? 0 };
}

/** Where the card is now, measured in the page. */
export function measurePlace(card: HTMLElement): CardPlace {
  return { x: card.offsetLeft, y: card.offsetTop, width: card.offsetWidth };
}

// A card with its own height grows taller with Shift and ↓. The stage's height follows its width,
// so for it any arrow makes it wider or narrower.
function resizeByKey(start: CardPlace, move: { x: number; y: number }): CardPlace {
  if (start.height === undefined) {
    return { ...start, width: start.width + (move.x + move.y) * ARROW_STEP };
  }
  return {
    ...start,
    width: start.width + move.x * ARROW_STEP,
    height: start.height + move.y * ARROW_STEP,
  };
}

// Arrow keys on the card itself move it; Shift and arrow keys resize it.
const placeAfterCardKey: KeyMove = (start, event) => {
  const move = ARROW_MOVES[event.key];
  if (move === undefined || event.target !== event.currentTarget) return undefined;
  if (event.shiftKey) return resizeByKey(start, move);
  return { ...start, x: start.x + move.x * ARROW_STEP, y: start.y + move.y * ARROW_STEP };
};

// When the workspace gets smaller, the card is pushed back inside it; the remembered place stays for later.
function useKeepInside<Place extends CardPlace>(
  { card, place, fit }: CardMoveParts<Place>,
  setLivePlace: (place: Place | undefined) => void,
): void {
  useEffect(() => {
    const area = card?.parentElement;
    if (card === null || area === null || area === undefined || place === undefined) return;
    const observer = new ResizeObserver(() => {
      // A workspace with no size is not laid out yet, so there is nothing to fit inside.
      if (area.clientWidth === 0) return;
      setLivePlace(fit(card, place));
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [card, place, fit, setLivePlace]);
}

/** Moves and resizes a card over the workspace by pointer and by keys, keeping it inside. */
export function useCardMoves<Place extends CardPlace>(parts: CardMoveParts<Place>) {
  const { card, fit, remember, placeAfterKey = placeAfterCardKey } = parts;
  // Differs from the remembered place during a drag, or while the workspace is too small for it.
  const [livePlace, setLivePlace] = useState<Place | undefined>(undefined);
  useKeepInside(parts, setLivePlace);
  const shownPlace = livePlace ?? parts.place;

  function moveByKey(event: KeyboardEvent): void {
    if (card === null) return;
    const next = placeAfterKey(shownPlace ?? measurePlace(card), event);
    if (next === undefined) return;
    event.preventDefault();
    setLivePlace(undefined);
    remember(fit(card, next));
  }

  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    if (card === null || event.button !== 0) return;
    const start = shownPlace ?? measurePlace(card);
    let latest = fit(card, start);
    followDrag(
      event,
      (moveX, moveY) => {
        latest = fit(card, change(start, moveX, moveY));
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

/** What a card's header and resize corner need from its moves. */
export type CardMoves = Pick<ReturnType<typeof useCardMoves>, 'moveByKey' | 'followPointer'>;
