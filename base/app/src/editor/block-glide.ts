import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import type { BlockId, Position } from '@rbs/plugin-api';
import type { StackLayout } from './layout-types';

// Where each block was last drawn in the world. A block drawn somewhere new glides from here (08 §6.4).
// It is one map for the page: a block id is unique, and a block leaves it soon after it stops being drawn.
const lastPlaces = new Map<BlockId, Position>();
const MILLISECONDS_PER_SECOND = 1000;

/** A CSS time variable in milliseconds. It reads `140ms`, or `.14s` once the build has shortened it. */
export function readMilliseconds(style: CSSStyleDeclaration, name: string): number {
  const time = style.getPropertyValue(name).trim();
  return time.endsWith('ms') ? parseFloat(time) : parseFloat(time) * MILLISECONDS_PER_SECOND;
}

// A block still gliding starts its next glide from where it shows now, so it never jumps.
function shownOffset(element: HTMLElement, offset: Position): Position {
  const running = element.getAnimations();
  if (running.length === 0) return offset;
  const shown = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  for (const animation of running) animation.cancel();
  return { x: offset.x + shown.m41, y: offset.y + shown.m42 };
}

// The time and easing are theme variables; with reduced motion the time is 0, so nothing moves.
function glide(element: HTMLElement, offset: Position): void {
  const style = getComputedStyle(element);
  const duration = readMilliseconds(style, '--rbs-motion-settle');
  if (!(duration > 0)) return;
  const from = shownOffset(element, offset);
  element.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: 'none' }], {
    duration,
    easing: style.getPropertyValue('--rbs-ease-settle'),
  });
}

/** Makes a drawn block glide from where it was last drawn to `place`, its new place in the world (08 §6.4). */
export function useGlide(element: RefObject<HTMLElement | null>, id: BlockId, place: Position) {
  useLayoutEffect(() => {
    const before = lastPlaces.get(id);
    lastPlaces.set(id, place);
    if (before === undefined || element.current === null) return;
    if (before.x === place.x && before.y === place.y) return;
    glide(element.current, { x: before.x - place.x, y: before.y - place.y });
  });
  useLayoutEffect(
    () => () => {
      // A block moved to another stack is drawn again in the same update, and keeps its place.
      const last = lastPlaces.get(id);
      queueMicrotask(() => {
        if (lastPlaces.get(id) === last) lastPlaces.delete(id);
      });
    },
    [id],
  );
}

function findPlaces(layouts: readonly StackLayout[]): Map<BlockId, Position> {
  const places = new Map<BlockId, Position>();
  for (const stack of layouts) {
    for (const box of stack.boxes) places.set(box.id, { x: stack.x + box.x, y: stack.y + box.y });
  }
  return places;
}

/** Makes dropped blocks glide in from the drag ghost, whose top-left corner was at `ghost` in the world (08 §6.4). */
export function glideFromGhost(
  layouts: readonly StackLayout[],
  dropped: { top: BlockId; ids: ReadonlySet<BlockId> },
  ghost: Position,
): void {
  const places = findPlaces(layouts);
  const landed = places.get(dropped.top);
  if (landed === undefined) return;
  for (const id of dropped.ids) {
    const place = places.get(id);
    if (place === undefined) continue;
    lastPlaces.set(id, { x: place.x + ghost.x - landed.x, y: place.y + ghost.y - landed.y });
  }
}
