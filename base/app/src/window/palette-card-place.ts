import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import { keepInside, readPlace } from '../tools/tool-place';
import type { AreaSize, CardPlace } from './card-place';
import { NARROWEST_PX } from './palette-width';
import type { BarLayout } from './palette-width';

/** What the window remembers about the palette bar for one layout: in its side bar or floating, and where (08 §5). */
export type PaletteCardMemory = { isFloating: boolean; place?: CardPlace };

// The floating bar sizes like a tool window: its own width and height, never smaller than this (09 §6.2).
const SMALLEST_CARD = { width: NARROWEST_PX, height: 160 };
// Its first place keeps this gap from the workspace's edges.
const EDGE_GAP_PX = 16;

/** The user setting that remembers the floating palette bar. One per layout, never in the project (09 §12). */
export function paletteCardSetting(layout: BarLayout): string {
  return `app.paletteCard.${layout}`;
}

/** Reads the stored memory. Stored data may be old or broken, so anything odd falls back to the side bar. */
export function readPaletteCardMemory(value: PlainValue | undefined): PaletteCardMemory {
  if (!isPlainObject(value)) return { isFloating: false };
  const isFloating = value.isFloating === true;
  const place = readPlace(value.place);
  return place === undefined ? { isFloating } : { isFloating, place };
}

/** The memory as plain data, ready to store. */
export function storedPaletteCard(memory: PaletteCardMemory): PlainObject {
  if (memory.place === undefined) return { isFloating: memory.isFloating };
  return { isFloating: memory.isFloating, place: { ...memory.place } };
}

/** Where the bar first floats: in the workspace's top corner, as wide as its side bar was, and as tall as fits. */
export function firstPlace(width: number, area: AreaSize): CardPlace {
  const height = Math.max(SMALLEST_CARD.height, area.height - 2 * EDGE_GAP_PX);
  return { x: EDGE_GAP_PX, y: EDGE_GAP_PX, width, height };
}

/** The place moved and sized so the floating bar fits inside the workspace. */
export function keepPaletteInside(place: CardPlace, area: AreaSize): CardPlace {
  return keepInside({ ...place, height: place.height ?? area.height }, area, SMALLEST_CARD);
}
