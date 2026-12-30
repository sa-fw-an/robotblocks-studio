import type { BlockBox, StackLayout } from './layout-types';
import type { Camera } from './workspace-view';

/** A box by its four edges, in px: in the world, or in the workspace from its starting edge. */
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

/** Where a world area shows in the workspace, in px from its starting edge and its top. */
export function onScreen(world: Area, camera: Camera): Area {
  return {
    left: world.left * camera.zoom + camera.x,
    top: world.top * camera.zoom + camera.y,
    right: world.right * camera.zoom + camera.x,
    bottom: world.bottom * camera.zoom + camera.y,
  };
}

/** Where a whole stack sits in the world. */
export function stackArea(stack: StackLayout): Area {
  return {
    left: stack.x,
    top: stack.y,
    right: stack.x + stack.width,
    bottom: stack.y + stack.height,
  };
}

/** The smallest area that holds all of these. */
export function areaAround(areas: readonly Area[]): Area {
  return {
    left: Math.min(...areas.map((area) => area.left)),
    top: Math.min(...areas.map((area) => area.top)),
    right: Math.max(...areas.map((area) => area.right)),
    bottom: Math.max(...areas.map((area) => area.bottom)),
  };
}

/** Where a drawn block sits in the world. */
export function worldArea(stack: StackLayout, box: BlockBox): Area {
  const left = stack.x + box.x;
  const top = stack.y + box.y;
  return { left, top, right: left + box.width, bottom: top + box.height };
}

/** Where a drawn block's own row sits in the world, without what its mouths hold. */
// A box drawn inside a big block then selects what it touches there, not the whole block.
export function rowArea(stack: StackLayout, box: BlockBox): Area {
  const area = worldArea(stack, box);
  const [firstMouth] = box.mouths;
  return firstMouth === undefined ? area : { ...area, bottom: stack.y + firstMouth.y };
}
