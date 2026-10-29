import type { PlainValue } from '@rbs/plugin-api';

/** The layouts that show the palette bar beside the workspace; a phone shows it as a drawer (09 §4). */
export type BarLayout = 'desktop' | 'tablet';

/** The palette bar's width is kept per user and per layout, not in the project (09 §12). */
export const WIDTH_SETTINGS: Record<BarLayout, string> = {
  desktop: 'app.paletteBarWidth',
  tablet: 'app.paletteBarTabletWidth',
};

/** The narrowest the palette bar can be made, in px. */
export const NARROWEST_PX = 200;

/** The widest the palette bar can be made, in px. A tablet keeps more room for blocks (09 §4). */
export const WIDEST_PX: Record<BarLayout, number> = { desktop: 440, tablet: 320 };

// A tablet starts narrower, to leave room for blocks (09 §4).
const STARTING_WIDTH_PX: Record<BarLayout, number> = { desktop: 256, tablet: 208 };

/** A width kept between the narrowest and the layout's widest, in whole px. */
export function keepWidthInRange(width: number, layout: BarLayout): number {
  return Math.round(Math.min(WIDEST_PX[layout], Math.max(NARROWEST_PX, width)));
}

/** The palette bar's width: the stored one, or the layout's starting width when none is stored. */
export function paletteWidth(stored: PlainValue | undefined, layout: BarLayout): number {
  // Stored data may be old or broken, so anything but a number starts fresh.
  if (typeof stored !== 'number' || !Number.isFinite(stored)) return STARTING_WIDTH_PX[layout];
  return keepWidthInRange(stored, layout);
}
