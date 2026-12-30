import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import type { LayoutSize } from '../window/layout-size';
import { clamp } from '../window/card-place';

/** Where a floating tool window sits, in pixels from the top and from the starting edge of the workspace, and its size.
 * Until the user moves or sizes the window it has no height here: it is as tall as the tool needs. */
export type ToolPlace = { x: number; y: number; width: number; height?: number };

/** What the window remembers about one tool for one layout size: docked or floating, and where. With no
    choice stored the tool opens as its definition says. */
export type ToolMemory = { isDocked?: boolean; place?: ToolPlace };

/** The smallest size a tool allows, and the size of the area it must stay inside. */
export type Size = { width: number; height: number };

const FIRST_GAP = 16;
// Each new window starts a little below and after the last, so none hides another completely.
const CASCADE_STEP = 32;
const FIRST_WIDTH = 420;

/** The user setting that remembers every tool's window for one layout size. Never in the project. */
export function toolWindowsSetting(size: LayoutSize): string {
  return `app.toolWindows.${size}`;
}

/** The user setting that keeps what one tool saved, like its grid size. */
export function toolSavedSetting(tool: string): string {
  return `app.toolSaved.${tool}`;
}

// Reads a stored place with a width and a height; anything else gives undefined.
function readPlace(value: PlainValue | undefined): ToolPlace | undefined {
  if (!isPlainObject(value)) return undefined;
  const { x, y, width, height } = value;
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  if (typeof width !== 'number' || typeof height !== 'number') return undefined;
  return { x, y, width, height };
}

/** Reads one tool's stored memory. Stored data may be old or broken, so anything odd is left out. */
export function readToolMemory(stored: PlainValue | undefined, tool: string): ToolMemory {
  const value = isPlainObject(stored) ? stored[tool] : undefined;
  if (!isPlainObject(value)) return {};
  const memory: ToolMemory = {};
  if (typeof value.isDocked === 'boolean') memory.isDocked = value.isDocked;
  const place = readPlace(value.place);
  if (place !== undefined) memory.place = place;
  return memory;
}

/** Every tool's memory for one layout size, with one tool's changed, ready to store. */
export function withToolMemory(
  stored: PlainValue | undefined,
  tool: string,
  memory: ToolMemory,
): PlainObject {
  const all = isPlainObject(stored) ? stored : {};
  const value: PlainObject = {};
  if (memory.isDocked !== undefined) value.isDocked = memory.isDocked;
  if (memory.place !== undefined) value.place = { ...memory.place };
  return { ...all, [tool]: value };
}

/** The place moved and sized so the window fits: inside the area, and never smaller than the tool allows while the area has the room. */
export function keepInside(place: ToolPlace, area: Size, smallest: Size): ToolPlace {
  const smallestWidth = Math.min(smallest.width, area.width);
  const smallestHeight = Math.min(smallest.height, area.height);
  const width = clamp(place.width, smallestWidth, area.width);
  const x = clamp(place.x, 0, area.width - width);
  if (place.height === undefined) {
    return { x, y: clamp(place.y, 0, area.height - smallestHeight), width };
  }
  const height = clamp(place.height, smallestHeight, area.height);
  return { x, y: clamp(place.y, 0, area.height - height), width, height };
}

/** Where a tool's window first opens, as tall as the tool needs: the n-th open window steps down and along from the top corner. */
export function firstPlace(openBefore: number, smallest: Size): ToolPlace {
  const step = FIRST_GAP + openBefore * CASCADE_STEP;
  return {
    x: step,
    y: step,
    width: Math.max(smallest.width, FIRST_WIDTH),
  };
}
