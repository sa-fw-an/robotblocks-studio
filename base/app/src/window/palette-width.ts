import type { PlainValue } from '@rbs/plugin-api';

/** The palette bar's width is kept per user, not in the project (09 §12). */
export const WIDTH_SETTING = 'app.paletteBarWidth';

/** The narrowest the palette bar can be made, in px. */
export const NARROWEST_PX = 200;

/** The widest the palette bar can be made, in px. */
export const WIDEST_PX = 440;

// A tablet starts narrower, to leave room for blocks (09 §4).
const STARTING_WIDTH_PX = { desktop: 256, tablet: 208 };

/** A width kept between the narrowest and the widest, in whole px. */
export function keepWidthInRange(width: number): number {
  return Math.round(Math.min(WIDEST_PX, Math.max(NARROWEST_PX, width)));
}

/** The palette bar's width: the stored one, or the layout's starting width when none is stored. */
export function paletteWidth(stored: PlainValue | undefined, layout: 'desktop' | 'tablet'): number {
  // Stored data may be old or broken, so anything but a number starts fresh.
  if (typeof stored !== 'number' || !Number.isFinite(stored)) return STARTING_WIDTH_PX[layout];
  return keepWidthInRange(stored);
}
