import type { PluginApi } from '@rbs/plugin-api';
import { colorToRgb } from './color-formula';
import { colorFromRgb } from './color-model';
import type { StageColor, StagePoint, StagePointerEvent, StagePointerService } from './services';
import { findStage } from './stage-booking';
import { dressedSprites } from './stage-picture';
import type { StagePicture } from './stage-picture';

/** One pixel's colour, each part 0 to 255, and how see-through it is (alpha 0 is clear). */
export type Pixel = { red: number; green: number; blue: number; alpha: number };

/** The pointer over one stage: where it is, what it is over, and who listens. */
export type StagePointer = {
  // Undefined until the pointer first comes onto the stage; after that, its last point.
  at: StagePoint | undefined;
  isDown: boolean;
  // The sprite under the pointer, by id, so leaving it can be told.
  overSprite: string | undefined;
  listeners: Set<(event: StagePointerEvent) => void>;
  // Only while the stage view is on screen: reads the painted picture at a stage point.
  readPixel: ((at: StagePoint) => Pixel) | undefined;
};

// The view reaches its pointer through the plugin's `api`, like the stage itself.
const pointers = new WeakMap<PluginApi, StagePointer>();

export function findPointer(api: PluginApi): StagePointer {
  const pointer = pointers.get(api);
  if (pointer === undefined) throw new Error('The stage pointer has not started');
  return pointer;
}

const OPAQUE = 255;

// A see-through pixel shows part of the background behind the drawing, so the two are mixed.
function rgbAt(pointer: StagePointer, at: StagePoint, background: () => StageColor) {
  const behind = colorToRgb(background());
  const pixel = pointer.readPixel?.(at);
  if (pixel === undefined) return behind;
  const amount = pixel.alpha / OPAQUE;
  const mix = (front: number, back: number) => Math.round(front * amount + back * (1 - amount));
  return {
    red: mix(pixel.red, behind.red),
    green: mix(pixel.green, behind.green),
    blue: mix(pixel.blue, behind.blue),
  };
}

// Where the screen shows the background, give the background itself: turning its red, green
// and blue back into hue, shade and grey would come out a little different.
function colorAt(pointer: StagePointer, at: StagePoint, background: () => StageColor) {
  const color = background();
  const behind = colorToRgb(color);
  const { red, green, blue } = rgbAt(pointer, at, () => color);
  const isBackground = red === behind.red && green === behind.green && blue === behind.blue;
  return isBackground ? color : colorFromRgb(red, green, blue);
}

/** Gives the `stage.pointer` service. Call it in `start`, after `startStage`. */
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
    rgbAt: (at) => rgbAt(pointer, at, () => picture.background ?? findBackground()),
  };
  api.services.provide('stage.pointer', service);
}

/** The sprite on top under a stage point, by id. Each sprite is hit within a square as wide as its size. */
export function spriteAt(picture: StagePicture, at: StagePoint): string | undefined {
  const topFirst = dressedSprites(picture).toReversed();
  const hit = topFirst.find(({ sprite }) => {
    const half = sprite.size / 2;
    return Math.abs(at.x - sprite.at.x) <= half && Math.abs(at.y - sprite.at.y) <= half;
  });
  return hit?.id;
}

function tell(pointer: StagePointer, event: StagePointerEvent): void {
  for (const hear of pointer.listeners) hear(event);
}

// Tells listeners when the pointer, now at `where`, left one sprite or came over another.
function changeSprite(pointer: StagePointer, sprite: string | undefined, where: StagePoint): void {
  if (sprite === pointer.overSprite) return;
  const left = pointer.overSprite;
  pointer.overSprite = sprite;
  if (left !== undefined) tell(pointer, { kind: 'leaveSprite', at: where, sprite: left });
  if (sprite !== undefined) tell(pointer, { kind: 'enterSprite', at: where, sprite });
}

/** The pointer moved to a stage point: tells listeners about sprites it entered or left. */
export function movePointer(pointer: StagePointer, picture: StagePicture, at: StagePoint): void {
  pointer.at = at;
  changeSprite(pointer, spriteAt(picture, at), at);
}

/** The pointer left the stage: it keeps its last point, its button counts as up, and it leaves any sprite. */
export function leavePointer(pointer: StagePointer): void {
  pointer.isDown = false;
  changeSprite(pointer, undefined, pointer.at ?? { x: 0, y: 0 });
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
