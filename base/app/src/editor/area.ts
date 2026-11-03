import type { BlockBox, StackLayout } from './layout-types';

/** A box by its four edges, in px: in the world, or in the workspace from its starting edge (08 §4.3). */
export type Area = { left: number; top: number; right: number; bottom: number };

/** True when two areas share some space. Areas that only touch at an edge don't. */
export function overlaps(first: Area, second: Area): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

/** Where a drawn block sits in the world. */
export function worldArea(stack: StackLayout, box: BlockBox): Area {
  const left = stack.x + box.x;
  const top = stack.y + box.y;
  return { left, top, right: left + box.width, bottom: top + box.height };
}
