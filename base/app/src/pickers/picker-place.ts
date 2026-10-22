/** A box on screen, in px from the window's top left corner. */
export type ScreenBox = { left: number; top: number; width: number; height: number };

/** A size in px. */
export type Size = { width: number; height: number };

const GAP_PX = 8;

function keepInside(start: number, length: number, room: number): number {
  const largestStart = room - length - GAP_PX;
  return Math.max(GAP_PX, Math.min(start, largestStart));
}

// Opens below the slot, or above it when there is no room below, and never off screen (08 §11.1).
// Right to left, it lines up with the slot's right edge instead of its left (09 §9.5).
export function placePicker(
  slot: ScreenBox | undefined,
  picker: Size,
  windowSize: Size,
  isMirrored: boolean,
): { left: number; top: number } {
  if (slot === undefined) {
    return {
      left: keepInside((windowSize.width - picker.width) / 2, picker.width, windowSize.width),
      top: keepInside((windowSize.height - picker.height) / 2, picker.height, windowSize.height),
    };
  }
  const below = slot.top + slot.height + GAP_PX;
  const hasRoomBelow = below + picker.height + GAP_PX <= windowSize.height;
  const top = hasRoomBelow ? below : slot.top - GAP_PX - picker.height;
  const start = isMirrored ? slot.left + slot.width - picker.width : slot.left;
  return {
    left: keepInside(start, picker.width, windowSize.width),
    top: keepInside(top, picker.height, windowSize.height),
  };
}
