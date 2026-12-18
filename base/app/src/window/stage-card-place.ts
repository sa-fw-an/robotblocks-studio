import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import { clamp } from './card-place';
import type { AreaSize, CardPlace } from './card-place';
import type { LayoutSize } from './layout-size';

/** How the stage is shown: as a floating window, filling the screen, or minimized to the tray. */
export type StageMode = 'card' | 'full' | 'minimized';

/** The workspace corner the stage window sits in when it is not being dragged. */
export type StageCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/** What the window remembers about the stage window for one layout size. With no corner it sits in its first
    corner, and with no width at its first width. */
export type StageCardMemory = { mode: StageMode; corner?: StageCorner; width?: number };

/** How far the window sits from each edge of the workspace in its corner, in pixels; `auto` for the far edges. */
type CornerPlace = {
  top: number | 'auto';
  bottom: number | 'auto';
  left: number | 'auto';
  right: number | 'auto';
};

const STAGE_MODES: readonly string[] = ['card', 'full', 'minimized'];
const STAGE_CORNERS: readonly string[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
// Older versions called the minimized stage hidden.
const OLD_HIDDEN_MODE = 'hidden';
const MIN_CARD_WIDTH = 240;
const MAX_CARD_SHARE = 0.6; // at most 60% of the workspace

// The gap between the stage window and the workspace's edges in its corner.
const CORNER_GAP = 16;

/** The strip at the bottom of the workspace the card keeps clear: the trash, Home and zoom buttons, 12 px up, 44 px tall, plus a gap. */
export const WORKSPACE_BUTTONS_ROOM = 64;

/** The user setting that remembers the card. One per layout size, never in the project. */
export function stageCardSetting(size: LayoutSize): string {
  return `app.stageCard.${size}`;
}

function isStageMode(value: PlainValue | undefined): value is StageMode {
  return typeof value === 'string' && STAGE_MODES.includes(value);
}

function readMode(value: PlainValue | undefined): StageMode {
  if (value === OLD_HIDDEN_MODE) return 'minimized';
  return isStageMode(value) ? value : 'card';
}

function isStageCorner(value: PlainValue | undefined): value is StageCorner {
  return typeof value === 'string' && STAGE_CORNERS.includes(value);
}

// Older versions kept a whole place; only its width still counts.
function readWidth(value: PlainObject): number | undefined {
  if (typeof value.width === 'number') return value.width;
  const oldPlace = value.place;
  if (isPlainObject(oldPlace) && typeof oldPlace.width === 'number') return oldPlace.width;
  return undefined;
}

/** Reads the stored memory. Stored data may be old or broken, so anything odd falls back to a window in its first corner. */
export function readStageCardMemory(value: PlainValue | undefined): StageCardMemory {
  if (!isPlainObject(value)) return { mode: 'card' };
  const memory: StageCardMemory = { mode: readMode(value.mode) };
  if (isStageCorner(value.corner)) memory.corner = value.corner;
  const width = readWidth(value);
  if (width !== undefined) memory.width = width;
  return memory;
}

/** The memory as plain data, ready to store. */
export function storedStageCard(memory: StageCardMemory): PlainObject {
  const stored: PlainObject = { mode: memory.mode };
  if (memory.corner !== undefined) stored.corner = memory.corner;
  if (memory.width !== undefined) stored.width = memory.width;
  return stored;
}

/** The card's height for a width: its header and borders, then the stage at its aspect ratio. */
export type CardShape = { headerHeight: number; ratio: number };

/** The place moved and sized so the card fits: 240 px wide or more, at most 60% of the workspace, inside it. */
// It also stays above the workspace buttons; on a short workspace that wins over the 240 px.
export function keepInside(place: CardPlace, area: AreaSize, shape: CardShape): CardPlace {
  const room = area.height - WORKSPACE_BUTTONS_ROOM;
  const widestThatFits = (room - shape.headerHeight) * shape.ratio;
  const smallest = Math.min(MIN_CARD_WIDTH, widestThatFits);
  const width = clamp(place.width, smallest, Math.min(area.width * MAX_CARD_SHARE, widestThatFits));
  const height = shape.headerHeight + width / shape.ratio;
  return {
    x: clamp(place.x, 0, area.width - width),
    y: clamp(place.y, 0, room - height),
    width,
  };
}

/** The corner whose quarter of the workspace holds the middle of the window. The strip kept for the workspace
    buttons doesn't count. */
export function nearestCorner(place: CardPlace & { height: number }, area: AreaSize): StageCorner {
  const middleX = place.x + place.width / 2;
  const middleY = place.y + place.height / 2;
  const isTop = middleY < (area.height - WORKSPACE_BUTTONS_ROOM) / 2;
  const isLeft = middleX < area.width / 2;
  return `${isTop ? 'top' : 'bottom'}-${isLeft ? 'left' : 'right'}`;
}

/** The corner an arrow key moves the window to: Left and Right change the side, Up and Down the edge. */
export function cornerAfterArrow(corner: StageCorner, move: { x: number; y: number }): StageCorner {
  const isTop = move.y === 0 ? corner.startsWith('top') : move.y < 0;
  const isLeft = move.x === 0 ? corner.endsWith('left') : move.x < 0;
  return `${isTop ? 'top' : 'bottom'}-${isLeft ? 'left' : 'right'}`;
}

/** Where the window sits in a corner: a gap from the two near edges. At the bottom it stays above the workspace
    buttons; stage-card.css lifts it more while the tray shows. */
export function cornerPlace(corner: StageCorner): CornerPlace {
  const isTop = corner.startsWith('top');
  const isLeft = corner.endsWith('left');
  return {
    top: isTop ? CORNER_GAP : 'auto',
    bottom: isTop ? 'auto' : WORKSPACE_BUTTONS_ROOM,
    left: isLeft ? CORNER_GAP : 'auto',
    right: isLeft ? 'auto' : CORNER_GAP,
  };
}
