import type { StagePoint } from './services';
import { movePointer, pressPointer } from './stage-pointer';
import type { Pixel, StagePointer } from './stage-pointer';
import type { StagePicture } from './stage-picture';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

const CLEAR_PIXEL: Pixel = { red: 0, green: 0, blue: 0, alpha: 0 };

/** A box on the screen and the stage point in its middle; for the canvas it is in device pixels. */
type View = { left: number; top: number; width: number; height: number; middle: StagePoint };

function unitsPerPixel(view: View): number {
  return 1 / Math.min(view.width / STAGE_WIDTH, view.height / STAGE_HEIGHT);
}

/** The stage point under a point on the screen. Stage y goes up; screen y goes down (11 §5.2). */
export function toStagePoint(view: View, screenX: number, screenY: number): StagePoint {
  const units = unitsPerPixel(view);
  return {
    x: view.middle.x + (screenX - view.left - view.width / 2) * units,
    y: view.middle.y - (screenY - view.top - view.height / 2) * units,
  };
}

function readPixel(canvas: HTMLCanvasElement, middle: StagePoint, at: StagePoint): Pixel {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const pixels = 1 / unitsPerPixel({ left: 0, top: 0, width, height, middle });
  const x = Math.floor(width / 2 + (at.x - middle.x) * pixels);
  const y = Math.floor(height / 2 - (at.y - middle.y) * pixels);
  const isOnCanvas = x >= 0 && y >= 0 && x < width && y < height;
  if (context === null || !isOnCanvas) return CLEAR_PIXEL;
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(x, y, 1, 1).data;
  return { red, green, blue, alpha };
}

/** The holder of the stage canvases, the drawing canvas, the picture and its pointer. */
export type PointerParts = {
  holder: HTMLElement;
  drawing: HTMLCanvasElement;
  picture: StagePicture;
  pointer: StagePointer;
};

/** Follows the pointer over the stage view and lets the pointer read the drawing. Gives back a stop. */
export function watchPointer({ holder, drawing, picture, pointer }: PointerParts): () => void {
  const pointAt = (event: PointerEvent) => {
    const box = holder.getBoundingClientRect();
    const view = { left: box.left, top: box.top, width: box.width, height: box.height };
    return toStagePoint({ ...view, middle: picture.middle }, event.clientX, event.clientY);
  };
  const onMove = (event: PointerEvent) => {
    movePointer(pointer, picture, pointAt(event));
  };
  const onDown = (event: PointerEvent) => {
    pressPointer(pointer, picture, pointAt(event), true);
  };
  const onUp = (event: PointerEvent) => {
    pressPointer(pointer, picture, pointAt(event), false);
  };
  const onLeave = () => {
    pointer.isDown = false;
    movePointer(pointer, picture, undefined);
  };
  holder.addEventListener('pointermove', onMove);
  holder.addEventListener('pointerdown', onDown);
  holder.addEventListener('pointerup', onUp);
  holder.addEventListener('pointerleave', onLeave);
  pointer.readPixel = (at) => readPixel(drawing, picture.middle, at);
  return () => {
    holder.removeEventListener('pointermove', onMove);
    holder.removeEventListener('pointerdown', onDown);
    holder.removeEventListener('pointerup', onUp);
    holder.removeEventListener('pointerleave', onLeave);
    pointer.readPixel = undefined;
  };
}
