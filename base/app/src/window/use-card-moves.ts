import { useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { keepInside } from './stage-card-place';
import type { AreaSize, CardPlace } from './stage-card-place';

const KEY_STEP = 16;
const KEY_MOVES: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

type CardMoveParts = {
  card: HTMLElement | null;
  // The remembered place, or undefined while the card is in its starting corner.
  place: CardPlace | undefined;
  ratio: number;
  remember: (place: CardPlace) => void;
};

/** How a drag changes the place it started from, given how far the pointer moved. */
export type PlaceChange = (start: CardPlace, moveX: number, moveY: number) => CardPlace;

function measureArea(card: HTMLElement): AreaSize {
  const area = card.parentElement;
  return { width: area?.clientWidth ?? 0, height: area?.clientHeight ?? 0 };
}

// The card's height follows its width, because the stage keeps its aspect ratio (09 §4.1).
function fitInside(card: HTMLElement, place: CardPlace, ratio: number): CardPlace {
  const heightFor = (width: number) => card.offsetHeight + (width - card.offsetWidth) / ratio;
  return keepInside(place, measureArea(card), heightFor);
}

function measurePlace(card: HTMLElement): CardPlace {
  return { x: card.offsetLeft, y: card.offsetTop, width: card.offsetWidth };
}

// Arrow keys move the card; Shift and arrow keys make it wider or narrower (09 §4.1).
function placeAfterKey(start: CardPlace, event: KeyboardEvent): CardPlace | undefined {
  const move = KEY_MOVES[event.key];
  if (move === undefined) return undefined;
  if (event.shiftKey) return { ...start, width: start.width + (move.x + move.y) * KEY_STEP };
  return { ...start, x: start.x + move.x * KEY_STEP, y: start.y + move.y * KEY_STEP };
}

// When the workspace gets smaller, the card is pushed back inside it; the remembered place stays for later (09 §4.1).
function useKeepInside(
  { card, place, ratio }: CardMoveParts,
  setLivePlace: (place: CardPlace | undefined) => void,
): void {
  useEffect(() => {
    const area = card?.parentElement;
    if (card === null || area === null || area === undefined || place === undefined) return;
    const observer = new ResizeObserver(() => {
      // A workspace with no size is not laid out yet, so there is nothing to fit inside.
      if (area.clientWidth === 0) return;
      setLivePlace(fitInside(card, place, ratio));
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [card, place, ratio, setLivePlace]);
}

/** Moves and resizes the stage card by pointer and by keys, keeping it inside the workspace (09 §4.1). */
export function useCardMoves(parts: CardMoveParts) {
  const { card, ratio, remember } = parts;
  // Differs from the remembered place during a drag, or while the workspace is too small for it.
  const [livePlace, setLivePlace] = useState<CardPlace | undefined>(undefined);
  useKeepInside(parts, setLivePlace);
  const shownPlace = livePlace ?? parts.place;

  function moveByKey(event: KeyboardEvent): void {
    if (card === null || event.target !== event.currentTarget) return;
    const next = placeAfterKey(shownPlace ?? measurePlace(card), event);
    if (next === undefined) return;
    event.preventDefault();
    setLivePlace(undefined);
    remember(fitInside(card, next, ratio));
  }

  // Pointer capture keeps the drag going when the pointer leaves the handle; losing it ends the drag.
  function followPointer(event: PointerEvent<HTMLElement>, change: PlaceChange): void {
    if (card === null || event.button !== 0) return;
    const start = shownPlace ?? measurePlace(card);
    let latest = start;
    const handle = event.currentTarget;
    const move = (moved: globalThis.PointerEvent) => {
      const next = change(start, moved.clientX - event.clientX, moved.clientY - event.clientY);
      latest = fitInside(card, next, ratio);
      setLivePlace(latest);
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('lostpointercapture', end);
      setLivePlace(undefined);
      remember(latest);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', end);
    handle.setPointerCapture(event.pointerId);
  }

  return { shownPlace, moveByKey, followPointer };
}
