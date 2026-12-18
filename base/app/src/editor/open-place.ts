import type { Position } from '@rbs/plugin-api';
import { overlaps } from './area';
import type { Area } from './area';
import type { StackLayout } from './layout-types';

// The room left between a new stack and the stack above it that was in its way.
const GAP_BELOW_STACK = 16;

type Size = { width: number; height: number };

function stackArea(stack: StackLayout): Area {
  return {
    left: stack.x,
    top: stack.y,
    right: stack.x + stack.width,
    bottom: stack.y + stack.height,
  };
}

function findStackInTheWay(stacks: readonly StackLayout[], place: Position, size: Size) {
  const area = {
    left: place.x,
    top: place.y,
    right: place.x + size.width,
    bottom: place.y + size.height,
  };
  return stacks.find((stack) => overlaps(stackArea(stack), area));
}

/** Where a new stack of this size goes so it covers no other stack: at `at`, or moved down below each stack in its way. */
export function findOpenPlace(stacks: readonly StackLayout[], at: Position, size: Size): Position {
  let place = at;
  let inTheWay = findStackInTheWay(stacks, place, size);
  while (inTheWay !== undefined) {
    place = { x: place.x, y: inTheWay.y + inTheWay.height + GAP_BELOW_STACK };
    inTheWay = findStackInTheWay(stacks, place, size);
  }
  return place;
}
