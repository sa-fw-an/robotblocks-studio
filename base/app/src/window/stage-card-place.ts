import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import type { LayoutSize } from './layout-size';

/** How the stage is shown: as a floating card, filling the screen, or folded into a small button (09 §4.1). */
export type StageMode = 'card' | 'full' | 'hidden';

/** Where the card sits inside the workspace, in pixels from its top-left corner, and how wide it is. */
export type CardPlace = { x: number; y: number; width: number };

/** What the window remembers about the stage card for one layout size (09 §4.1). */
export type StageCardMemory = { mode: StageMode; place?: CardPlace };

/** The size of the workspace the card must stay inside. */
export type AreaSize = { width: number; height: number };

const STAGE_MODES: readonly string[] = ['card', 'full', 'hidden'];
const MIN_CARD_WIDTH = 240; // 09 §4.1
const MAX_CARD_SHARE = 0.6; // 09 §4.1: at most 60% of the workspace

/** The user setting that remembers the card. One per layout size, never in the project (09 §4.1). */
export function stageCardSetting(size: LayoutSize): string {
  return `app.stageCard.${size}`;
}

function readPlace(value: PlainValue | undefined): CardPlace | undefined {
  if (!isPlainObject(value)) return undefined;
  const { x, y, width } = value;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number') return undefined;
  return { x, y, width };
}

function isStageMode(value: PlainValue | undefined): value is StageMode {
  return typeof value === 'string' && STAGE_MODES.includes(value);
}

/** Reads the stored memory. Stored data may be old or broken, so anything odd falls back to a card in its starting place. */
export function readStageCardMemory(value: PlainValue | undefined): StageCardMemory {
  if (!isPlainObject(value)) return { mode: 'card' };
  const mode = isStageMode(value.mode) ? value.mode : 'card';
  const place = readPlace(value.place);
  return place === undefined ? { mode } : { mode, place };
}

/** The memory as plain data, ready to store. */
export function storedStageCard(memory: StageCardMemory): PlainObject {
  if (memory.place === undefined) return { mode: memory.mode };
  return { mode: memory.mode, place: { ...memory.place } };
}

/** The value kept between smallest and biggest; when biggest is below smallest, smallest wins. */
export function clamp(value: number, smallest: number, biggest: number): number {
  return Math.min(Math.max(value, smallest), Math.max(smallest, biggest));
}

/** The place moved and sized so the card fits: at least 240 px wide, at most 60% of the workspace, fully inside it (09 §4.1). */
export function keepInside(
  place: CardPlace,
  area: AreaSize,
  heightFor: (width: number) => number,
): CardPlace {
  const width = clamp(place.width, MIN_CARD_WIDTH, area.width * MAX_CARD_SHARE);
  const height = heightFor(width);
  return {
    x: clamp(place.x, 0, area.width - width),
    y: clamp(place.y, 0, area.height - height),
    width,
  };
}
