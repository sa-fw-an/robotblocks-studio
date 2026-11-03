import { setStageUnits } from './paint-drawing';
import type { StageFrame } from './paint-drawing';
import type { StageShownSprite } from './services';
import { frameAt } from './sprite-frames';
import type { SpriteImage } from './sprite-frames';

const DEGREES_TO_RADIANS = Math.PI / 180;

/** Gives a sprite's loaded picture by its URL, or undefined while it is still loading. */
export type FindImage = (url: string) => SpriteImage | undefined;

/** Paints every sprite on top of what the canvas shows, each turned to its heading, as it shows at this run time. Gives back true when an animated picture is among them. */
export function paintSpritesOnTop(
  frame: StageFrame,
  sprites: Iterable<StageShownSprite>,
  findImage: FindImage,
  runTime: number,
): boolean {
  const context = frame.context;
  let isAnimated = false;
  setStageUnits(frame);
  for (const { sprite, shownAt } of sprites) {
    const loaded = findImage(sprite.image);
    if (loaded === undefined) continue;
    if (loaded.animation !== undefined) isAnimated = true;
    const height = (sprite.size * loaded.height) / loaded.width;
    context.save();
    context.translate(sprite.at.x, sprite.at.y);
    // Pictures are drawn with y going down; a heading turns clockwise from up (11 §5.3).
    context.scale(1, -1);
    context.rotate(sprite.heading * DEGREES_TO_RADIANS);
    const image = frameAt(loaded, runTime - shownAt);
    context.drawImage(image, -sprite.size / 2, -height / 2, sprite.size, height);
    context.restore();
  }
  return isAnimated;
}

/** Clears the sprite canvas and paints every sprite as it shows at this run time. Gives back true when an animated picture is among them. */
export function paintSprites(
  frame: StageFrame,
  sprites: Iterable<StageShownSprite>,
  findImage: FindImage,
  runTime: number,
): boolean {
  frame.context.setTransform(1, 0, 0, 1, 0, 0);
  frame.context.clearRect(0, 0, frame.width, frame.height);
  return paintSpritesOnTop(frame, sprites, findImage, runTime);
}
