import { paintBackdrop } from './paint-backdrop';
import { paintDrawing, setStageUnits } from './paint-drawing';
import type { StageContext, StageFrame } from './paint-drawing';
import { paintSprites } from './paint-sprites';
import type { FindImage } from './paint-sprites';
import type { StageColor } from './services';
import { dressedSprites } from './stage-picture';
import type { StagePicture } from './stage-picture';

/** What the painter paints from, and the two canvases it paints on: the drawing, and sprites on top. */
export type PainterParts = {
  picture: StagePicture;
  drawingContext: StageContext;
  spriteContext: StageContext;
  // The "default background" setting, for a picture whose background no block has set.
  findDefaultBackground: () => StageColor;
  findImage: FindImage;
};

/** Paints the picture. Call `resize` with the canvases' size in device pixels, then `paint` after changes. */
export type StagePainter = {
  resize(width: number, height: number): void;
  paint(): void;
};

// What the drawing canvas shows now, so the next paint knows what is new.
type Painted = { repaintCount: number | undefined; drawingCount: number };

// Drawings only pile up, so a usual frame paints just the new ones on top of what is there.
function paintDrawingCanvas(parts: PainterParts, frame: StageFrame, painted: Painted): void {
  const picture = parts.picture;
  let firstNew = painted.drawingCount;
  if (painted.repaintCount === picture.repaintCount) {
    setStageUnits(frame);
  } else {
    paintBackdrop(frame, picture.background ?? parts.findDefaultBackground(), picture.grid);
    firstNew = 0;
  }
  for (const drawing of picture.drawings.slice(firstNew)) {
    paintDrawing(frame.context, drawing);
  }
  painted.repaintCount = picture.repaintCount;
  painted.drawingCount = picture.drawings.length;
}

export function makeStagePainter(parts: PainterParts): StagePainter {
  const picture = parts.picture;
  let size = { width: 0, height: 0 };
  const painted: Painted = { repaintCount: undefined, drawingCount: 0 };

  function frameFor(context: StageContext): StageFrame {
    return { context, ...size, middle: picture.middle };
  }

  function paint(): void {
    paintDrawingCanvas(parts, frameFor(parts.drawingContext), painted);
    const sprites = dressedSprites(picture).map((dressed) => dressed.sprite);
    paintSprites(frameFor(parts.spriteContext), sprites, parts.findImage);
  }

  return {
    resize(width, height) {
      size = { width, height };
      // A canvas forgets what was on it when its size changes, so everything is painted again.
      painted.repaintCount = undefined;
      paint();
    },
    paint,
  };
}
