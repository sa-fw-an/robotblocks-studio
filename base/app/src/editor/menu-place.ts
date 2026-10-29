import type { Position } from '@rbs/plugin-api';
import type { Size } from '../pickers/picker-place';

const EDGE_PX = 4;

function keepInside(start: number, length: number, room: number): number {
  return Math.max(EDGE_PX, Math.min(start, room - length - EDGE_PX));
}

/** Where a menu sits: its corner on the point, hanging the reading way, or the other way where there is no room. Never off screen. */
export function placeMenu(
  at: Position,
  menu: Size,
  windowSize: Size,
  isMirrored: boolean,
): { left: number; top: number } {
  const hasRoomAfter = at.x + menu.width <= windowSize.width;
  const hasRoomBefore = at.x - menu.width >= 0;
  // Right to left, a menu hangs to the left of the point (09 §9.5).
  const isHangingLeft = isMirrored
    ? hasRoomBefore || !hasRoomAfter
    : !hasRoomAfter && hasRoomBefore;
  const hasRoomBelow = at.y + menu.height <= windowSize.height;
  return {
    left: keepInside(isHangingLeft ? at.x - menu.width : at.x, menu.width, windowSize.width),
    top: keepInside(hasRoomBelow ? at.y : at.y - menu.height, menu.height, windowSize.height),
  };
}
