import type { PluginApi } from '@rbs/plugin-api';
import { colorToRgb } from './color-formula';
import { colorFromRgb } from './color-model';
import type { StageColor, StagePoint, StagePointerEvent, StagePointerService } from './services';
import { dragSprite, grabSprite } from './sprite-drag';
import type { SpriteDrag } from './sprite-drag';
import { findStage } from './stage-booking';
import { dressedSprites } from './stage-picture';
import type { StagePicture } from './stage-picture';

/** One pixel's colour, each part 0 to 255, and how see-through it is (alpha 0 is clear). */
export type Pixel = { red: number; green: number; blue: number; alpha: number };

/** Who may drag sprites: which ones now, and what happens when one is let go. */
type DragRule = {
  canDrag: (sprite: string) => boolean;
  dropped: (sprite: string, at: StagePoint) => void;
};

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
  // Each says whether a sprite, by id, may be dragged now, and hears where it was let go.
  dragRules: Set<DragRule>;
  drag: SpriteDrag | undefined;
  // Only while the stage view is on screen: sets the CSS cursor over the stage; an empty text puts it back.
  showCursor: ((cursor: string) => void) | undefined;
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
    dragRules: new Set(),
    drag: undefined,
    showCursor: undefined,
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
    letDrag: (canDrag, dropped) => {
      const rule = { canDrag, dropped };
      pointer.dragRules.add(rule);
      return () => {
        pointer.dragRules.delete(rule);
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

function canDrag(pointer: StagePointer, sprite: string | undefined): sprite is string {
  if (sprite === undefined) return false;
  return [...pointer.dragRules].some((rule) => rule.canDrag(sprite));
}

// Lets go of a held sprite. One that moved is told to the rules that let it be dragged, with where it now is.
function letGo(pointer: StagePointer, picture: StagePicture): void {
  const drag = pointer.drag;
  pointer.drag = undefined;
  if (drag?.isMoving !== true) return;
  const place = picture.sprites.get(drag.sprite)?.at;
  if (place === undefined) return;
  for (const rule of pointer.dragRules) {
    if (rule.canDrag(drag.sprite)) rule.dropped(drag.sprite, place);
  }
}

function showCursor(pointer: StagePointer): void {
  const isGrabbing = pointer.drag?.isMoving === true;
  const canGrab = canDrag(pointer, pointer.overSprite);
  pointer.showCursor?.(isGrabbing ? 'grabbing' : canGrab ? 'grab' : '');
}

/** The pointer moved to a stage point: a held sprite follows it, and listeners hear about sprites it entered or left. */
export function movePointer(pointer: StagePointer, picture: StagePicture, at: StagePoint): void {
  pointer.at = at;
  if (pointer.drag !== undefined) dragSprite(picture, pointer.drag, at);
  changeSprite(pointer, spriteAt(picture, at), at);
  showCursor(pointer);
}

/** The pointer left the stage: it keeps its last point, its button counts as up, it lets go of a held sprite, and it leaves any sprite. */
export function leavePointer(pointer: StagePointer, picture: StagePicture): void {
  pointer.isDown = false;
  letGo(pointer, picture);
  changeSprite(pointer, undefined, pointer.at ?? { x: 0, y: 0 });
  showCursor(pointer);
}

/** A button went down or up at a stage point. Down on a sprite that may be dragged grabs it; up drops it.
    Up after a down on the stage is also a click, unless it dragged a sprite. */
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
  const hasDragged = pointer.drag?.isMoving === true;
  letGo(pointer, picture);
  if (isDown && canDrag(pointer, sprite)) pointer.drag = grabSprite(picture, sprite, at);
  tell(pointer, { kind: isDown ? 'down' : 'up', at, sprite });
  if (wasDown && !isDown && !hasDragged) tell(pointer, { kind: 'click', at, sprite });
  showCursor(pointer);
}
