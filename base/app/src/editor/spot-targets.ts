import type { BlockId, Position } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import type { BlockBox, StackLayout } from './layout-types';

/** A spot with where it is in the world, and which point of the moving blocks must come near it. */
export type SpotTarget = { spot: Spot; point: Position; offset: Position };

type FoundBox = { box: BlockBox; stack: StackLayout };

function indexBoxes(layouts: readonly StackLayout[]): Map<BlockId, FoundBox> {
  const found = new Map<BlockId, FoundBox>();
  for (const stack of layouts) {
    for (const box of stack.boxes) found.set(box.id, { box, stack });
  }
  return found;
}

function spotPoint(spot: Spot, boxes: Map<BlockId, FoundBox>): Position | undefined {
  if (spot.kind === 'newStack') return undefined;
  const found = boxes.get(spot.kind === 'aboveStack' ? spot.top : spot.block);
  if (found === undefined) return undefined;
  const { box, stack } = found;
  if (spot.kind === 'aboveStack') return { x: stack.x, y: stack.y };
  if (spot.kind === 'next') return { x: stack.x + box.x, y: stack.y + box.y + box.height };
  const part =
    spot.kind === 'mouth'
      ? box.mouths.find((mouth) => mouth.mouth === spot.mouth)
      : box.slots.find((slot) => slot.slot === spot.slot && slot.index === spot.index);
  return part === undefined ? undefined : { x: stack.x + part.x, y: stack.y + part.y };
}

/** Where one spot is in the world, for the keyboard's drop preview. A new stack is at its own place. */
export function findSpotPoint(spot: Spot, layouts: readonly StackLayout[]): Position | undefined {
  if (spot.kind === 'newStack') return { x: spot.x, y: spot.y };
  return spotPoint(spot, indexBoxes(layouts));
}

// Above a stack, the bottom of the moving blocks meets it; a moving Start meets it with its mouth (08 §6.2).
function movingOffset(spot: Spot, chunk: StackLayout): Position {
  if (spot.kind !== 'aboveStack') return { x: 0, y: 0 };
  const topBox = chunk.boxes.find((box) => box.id === chunk.top);
  const mouth = topBox?.shape === 'start' ? topBox.mouths[0] : undefined;
  return mouth === undefined ? { x: 0, y: chunk.height } : { x: mouth.x, y: mouth.y };
}

/** Where each spot is in the world, worked out from the stack layouts. A new stack has no point. */
export function placeSpots(
  spots: readonly Spot[],
  layouts: readonly StackLayout[],
  chunk: StackLayout,
): SpotTarget[] {
  const boxes = indexBoxes(layouts);
  return spots.flatMap((spot) => {
    const point = spotPoint(spot, boxes);
    return point === undefined ? [] : [{ spot, point, offset: movingOffset(spot, chunk) }];
  });
}

/** The closest spot within `reach` world px of the moving blocks at `corner`, or none (08 §6.2). */
export function findNearestTarget(
  targets: readonly SpotTarget[],
  corner: Position,
  reach: number,
): SpotTarget | undefined {
  let nearest: SpotTarget | undefined;
  let nearestDistance = reach;
  for (const target of targets) {
    const distance = Math.hypot(
      corner.x + target.offset.x - target.point.x,
      corner.y + target.offset.y - target.point.y,
    );
    // On a tie a slot wins over a stack spot (08 §6.2 step 4).
    const isTieWinner = target.spot.kind === 'slot' && nearest?.spot.kind !== 'slot';
    const isNearer = nearest === undefined ? distance <= reach : distance < nearestDistance;
    if (!isNearer && !(distance === nearestDistance && isTieWinner)) continue;
    nearest = target;
    nearestDistance = distance;
  }
  return nearest;
}
