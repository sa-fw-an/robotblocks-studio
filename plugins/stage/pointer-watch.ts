import { colorToRgb } from './color-formula';
import type { StageColor, StagePoint } from './services';
import { leavePointer, movePointer, pressPointer } from './stage-pointer';
import type { Pixel, StagePointer } from './stage-pointer';
import type { StagePicture } from './stage-picture';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

const CLEAR_PIXEL: Pixel = { red: 0, green: 0, blue: 0, alpha: 0 };

/** A box on the screen and the stage point in its middle; for the canvas it is in device pixels. */
type View = { left: number; top: number; width: number; height: number; middle: StagePoint };

function unitsPerPixel(view: View): number {
  return 1 / Math.min(view.width / STAGE_WIDTH, view.height / STAGE_HEIGHT);
}

/** The stage point under a point on the screen. Stage y goes up; screen y goes down. */
export function toStagePoint(view: View, screenX: number, screenY: number): StagePoint {
  const units = unitsPerPixel(view);
  return {
    x: view.middle.x + (screenX - view.left - view.width / 2) * units,
    y: view.middle.y - (screenY - view.top - view.height / 2) * units,
  };
}

/** A canvas the pointer can read a pixel from: a stage layer, or a stand-in in a test. */
export type PixelCanvas = {
  width: number;
  height: number;
  getContext(kind: '2d'): Pick<CanvasRenderingContext2D, 'getImageData'> | null;
};

function readPixel(canvas: PixelCanvas, middle: StagePoint, at: StagePoint): Pixel {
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

function isScreenColor(pixel: Pixel, color: StageColor): boolean {
  const { red, green, blue } = colorToRgb(color);
  return pixel.red === red && pixel.green === green && pixel.blue === blue;
}

/** The stage layers a pixel is read from, and the background the screen paints when no block set one. */
type PixelLayers = {
  drawing: PixelCanvas;
  backdrop: PixelCanvas;
  screenBackground: () => StageColor;
};

/** The pixel at a stage point: the drawing's, or where the drawing is clear, the backdrop's, grid lines included.
    Where the backdrop shows only the screen's background, the pixel is clear, so the project's own background
    is read instead: a dark theme never changes what a block reads. */
export function readStagePixel(layers: PixelLayers, middle: StagePoint, at: StagePoint): Pixel {
  const drawn = readPixel(layers.drawing, middle, at);
  if (drawn.alpha !== 0) return drawn;
  const backdrop = readPixel(layers.backdrop, middle, at);
  return isScreenColor(backdrop, layers.screenBackground()) ? CLEAR_PIXEL : backdrop;
}

/** The holder of the stage canvases, the drawing and backdrop canvases, the picture and its pointer. */
export type PointerParts = PixelLayers & {
  holder: HTMLElement;
  picture: StagePicture;
  pointer: StagePointer;
};

type PointerKind = 'pointermove' | 'pointerdown' | 'pointerup' | 'pointerleave' | 'pointercancel';

// What each pointer event on the stage view does to the stage's pointer.
function makeHandlers(parts: PointerParts): Record<PointerKind, (event: PointerEvent) => void> {
  const { holder, picture, pointer } = parts;
  const pointAt = (event: PointerEvent) => {
    const box = holder.getBoundingClientRect();
    const view = { left: box.left, top: box.top, width: box.width, height: box.height };
    return toStagePoint({ ...view, middle: picture.middle }, event.clientX, event.clientY);
  };
  return {
    pointermove: (event) => {
      movePointer(pointer, picture, pointAt(event));
    },
    pointerdown: (event) => {
      // Keeps the moves coming when a drag goes past the stage's edge.
      holder.setPointerCapture(event.pointerId);
      pressPointer(pointer, picture, pointAt(event), true);
    },
    pointerup: (event) => {
      pressPointer(pointer, picture, pointAt(event), false);
    },
    pointerleave: () => {
      leavePointer(pointer, picture);
    },
    pointercancel: () => {
      leavePointer(pointer, picture);
    },
  };
}

/** Follows the pointer over the stage view, lets the pointer read the picture and set the cursor. Gives back a stop. */
export function watchPointer(parts: PointerParts): () => void {
  const { holder, picture, pointer } = parts;
  const handlers = makeHandlers(parts);
  holder.addEventListener('pointermove', handlers.pointermove);
  holder.addEventListener('pointerdown', handlers.pointerdown);
  holder.addEventListener('pointerup', handlers.pointerup);
  holder.addEventListener('pointerleave', handlers.pointerleave);
  holder.addEventListener('pointercancel', handlers.pointercancel);
  pointer.readPixel = (at) => readStagePixel(parts, picture.middle, at);
  pointer.showCursor = (cursor) => {
    holder.style.cursor = cursor;
  };
  return () => {
    holder.removeEventListener('pointermove', handlers.pointermove);
    holder.removeEventListener('pointerdown', handlers.pointerdown);
    holder.removeEventListener('pointerup', handlers.pointerup);
    holder.removeEventListener('pointerleave', handlers.pointerleave);
    holder.removeEventListener('pointercancel', handlers.pointercancel);
    pointer.readPixel = undefined;
    pointer.showCursor = undefined;
  };
}
