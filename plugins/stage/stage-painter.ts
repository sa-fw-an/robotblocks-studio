import { paintBackdrop } from './paint-backdrop';
import { paintDrawing, setStageUnits } from './paint-drawing';
import type { StageContext, StageFrame } from './paint-drawing';
import { paintSpritesOnTop } from './paint-sprites';
import type { FindImage } from './paint-sprites';
import type { StageColor } from './services';
import { dressedSprites, spriteImages } from './stage-picture';
import type { StagePicture } from './stage-picture';

/** What the painter paints from, and the three canvases it paints on: the backdrop, the drawing over it, and sprites on top. */
export type PainterParts = {
  picture: StagePicture;
  backdropContext: StageContext;
  drawingContext: StageContext;
  spriteContext: StageContext;
  // The "default background" setting, for a picture whose background no block has set.
  findDefaultBackground: () => StageColor;
  findImage: FindImage;
  // True on a screen set to reduce motion, so sprite effects only brighten.
  isMotionReduced: () => boolean;
};

/** Paints the picture. Call `resize` with the canvases' size in device pixels, then `paint` after changes. */
export type StagePainter = {
  resize(width: number, height: number): void;
  /** Paints the picture as it shows at this run time. Gives back true while an animated GIF or a sprite effect shows, so the caller paints again on the next screen frame. */
  paint(runTime: number): boolean;
  /** Paints the backdrop again, as when the theme changes the default background, and leaves the drawing as it is. */
  repaintBackdrop(): void;
  /** True when an animated GIF or a sprite effect is on the stage: only then does the picture depend on the run time. */
  isAnimated(): boolean;
};

// What the backdrop and drawing canvases show now, so the next paint knows what is new.
type Painted = {
  repaintCount: number | undefined;
  backdropCount: number | undefined;
  drawingCount: number;
};

// Leaves the canvas in stage units, ready to paint on.
function clearCanvas(frame: StageFrame): void {
  frame.context.setTransform(1, 0, 0, 1, 0, 0);
  frame.context.clearRect(0, 0, frame.width, frame.height);
  setStageUnits(frame);
}

// The backdrop has its own canvas, so a new background or grid leaves the drawing as it is.
function paintBackdropCanvas(parts: PainterParts, frame: StageFrame, painted: Painted): void {
  const picture = parts.picture;
  if (painted.backdropCount === picture.backdropCount) return;
  paintBackdrop(frame, picture.background ?? parts.findDefaultBackground(), picture.grid);
  painted.backdropCount = picture.backdropCount;
}

// Drawings only pile up, so a usual frame paints just the new ones on top of what is there.
function paintDrawingCanvas(parts: PainterParts, frame: StageFrame, painted: Painted): void {
  const picture = parts.picture;
  let firstNew = painted.drawingCount;
  if (painted.repaintCount !== picture.repaintCount) {
    clearCanvas(frame);
    firstNew = 0;
  }
  setStageUnits(frame);
  for (const drawing of picture.drawings.slice(firstNew)) {
    paintDrawing(frame.context, drawing);
  }
  painted.repaintCount = picture.repaintCount;
  painted.drawingCount = picture.drawings.length;
}

export function makeStagePainter(parts: PainterParts): StagePainter {
  const picture = parts.picture;
  let size = { width: 0, height: 0 };
  const painted: Painted = { repaintCount: undefined, backdropCount: undefined, drawingCount: 0 };
  let lastRunTime = 0;

  function frameFor(context: StageContext): StageFrame {
    return { context, ...size, middle: picture.middle };
  }

  function paint(runTime: number): boolean {
    lastRunTime = runTime;
    paintBackdropCanvas(parts, frameFor(parts.backdropContext), painted);
    paintDrawingCanvas(parts, frameFor(parts.drawingContext), painted);
    const sprites = dressedSprites(picture);
    const moment = { runTime, isMotionReduced: parts.isMotionReduced() };
    const spriteFrame = frameFor(parts.spriteContext);
    clearCanvas(spriteFrame);
    // Growing lines change every few frames, so they share the sprite canvas, which is painted afresh each time.
    for (const drawing of picture.growing.values()) paintDrawing(spriteFrame.context, drawing);
    return paintSpritesOnTop(spriteFrame, sprites, parts.findImage, moment);
  }

  return {
    resize(width, height) {
      size = { width, height };
      // A canvas forgets what was on it when its size changes, so everything is painted again.
      painted.repaintCount = undefined;
      painted.backdropCount = undefined;
      paint(lastRunTime);
    },
    paint,
    repaintBackdrop() {
      painted.backdropCount = undefined;
      paint(lastRunTime);
    },
    isAnimated: () =>
      picture.effects.size > 0 ||
      [...spriteImages(picture)].some((image) => parts.findImage(image)?.animation !== undefined),
  };
}
