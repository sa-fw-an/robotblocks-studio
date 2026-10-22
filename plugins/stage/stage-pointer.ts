import type { PluginApi } from '@rbs/plugin-api';
import { colorFromHex } from './color-model';
import type { StageColor, StagePoint, StagePointerEvent, StagePointerService } from './services';
import { findStage } from './stage-booking';
import { dressedSprites } from './stage-picture';
import type { StagePicture } from './stage-picture';

/** One pixel's colour, each part 0 to 255, and how see-through it is (alpha 0 is clear). */
export type Pixel = { red: number; green: number; blue: number; alpha: number };

/** The pointer over one stage: where it is, what it is over, and who listens. */
export type StagePointer = {
  // Undefined while the pointer is off the stage.
  at: StagePoint | undefined;
  isDown: boolean;
  // The sprite under the pointer, by id, so leaving it can be told.
  overSprite: string | undefined;
  listeners: Set<(event: StagePointerEvent) => void>;
  // Only while the stage view is on screen: reads the painted picture at a stage point.
  readPixel: ((at: StagePoint) => Pixel) | undefined;
};

// The view reaches its pointer through the plugin's `api`, like the stage itself (09 §3.1).
const pointers = new WeakMap<PluginApi, StagePointer>();

export function findPointer(api: PluginApi): StagePointer {
  const pointer = pointers.get(api);
  if (pointer === undefined) throw new Error('The stage pointer has not started');
  return pointer;
}

function toHex(pixel: Pixel): string {
  const parts = [pixel.red, pixel.green, pixel.blue];
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

// A clear pixel shows the background behind the drawing, so that is its colour.
function colorAt(pointer: StagePointer, at: StagePoint, background: () => StageColor) {
  const pixel = pointer.readPixel?.(at);
  if (pixel === undefined || pixel.alpha === 0) return background();
  return colorFromHex(toHex(pixel));
}

/** Gives the `stage.pointer` service (11 §6.3). Call it in `start`, after `startStage`. */
export function startPointer(api: PluginApi, findBackground: () => StageColor): void {
  const pointer: StagePointer = {
    at: undefined,
    isDown: false,
    overSprite: undefined,
    listeners: new Set(),
    readPixel: undefined,
  };
  pointers.set(api, pointer);
  const picture = findStage(api).picture;
  const service: StagePointerService = {
    read: () => (pointer.at === undefined ? undefined : { at: pointer.at, isDown: pointer.isDown }),
    listen: (hear) => {
      pointer.listeners.add(hear);
      return () => {
        pointer.listeners.delete(hear);
      };
    },
    colorAt: (at) => colorAt(pointer, at, () => picture.background ?? findBackground()),
  };
  api.services.provide('stage.pointer', service);
}

/** The sprite on top under a stage point, by id. Each sprite is hit within a square as wide as its size. */
export function spriteAt(picture: StagePicture, at: StagePoint): string | undefined {
  const ids = [...picture.sprites.keys()];
  const sprites = dressedSprites(picture);
  for (let index = sprites.length - 1; index >= 0; index--) {
    const sprite = sprites[index];
    if (sprite === undefined) continue;
    const half = sprite.size / 2;
    const isInside = Math.abs(at.x - sprite.at.x) <= half && Math.abs(at.y - sprite.at.y) <= half;
    if (isInside) return ids[index];
  }
  return undefined;
}

function tell(pointer: StagePointer, event: StagePointerEvent): void {
  for (const hear of pointer.listeners) hear(event);
}

/** The pointer moved to a stage point, or off the stage with undefined: tells listeners about sprites it entered or left. */
export function movePointer(
  pointer: StagePointer,
  picture: StagePicture,
  at: StagePoint | undefined,
): void {
  pointer.at = at;
  const sprite = at === undefined ? undefined : spriteAt(picture, at);
  if (sprite === pointer.overSprite) return;
  const left = pointer.overSprite;
  pointer.overSprite = sprite;
  const where = at ?? { x: 0, y: 0 };
  if (left !== undefined) tell(pointer, { kind: 'leaveSprite', at: where, sprite: left });
  if (sprite !== undefined) tell(pointer, { kind: 'enterSprite', at: where, sprite });
}

/** A button went down or up at a stage point. Up after a down on the stage is also a click. */
export function pressPointer(
  pointer: StagePointer,
  picture: StagePicture,
  at: StagePoint,
  isDown: boolean,
): void {
  const wasDown = pointer.isDown;
  pointer.isDown = isDown;
  pointer.at = at;
  const sprite = spriteAt(picture, at);
  tell(pointer, { kind: isDown ? 'down' : 'up', at, sprite });
  if (wasDown && !isDown) tell(pointer, { kind: 'click', at, sprite });
}
