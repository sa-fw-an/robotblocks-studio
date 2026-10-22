import { setStageUnits } from './paint-drawing';
import type { StageFrame } from './paint-drawing';
import type { StageSprite } from './services';

const DEGREES_TO_RADIANS = Math.PI / 180;

/** A sprite's picture once it has loaded, with its size in pixels so it keeps its shape. */
export type SpriteImage = { image: CanvasImageSource; width: number; height: number };

/** Gives a sprite's loaded picture by its URL, or undefined while it is still loading. */
export type FindImage = (url: string) => SpriteImage | undefined;

/** Clears the sprite canvas and paints every sprite, each turned to its heading. */
export function paintSprites(
  frame: StageFrame,
  sprites: Iterable<StageSprite>,
  findImage: FindImage,
): void {
  const context = frame.context;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, frame.width, frame.height);
  setStageUnits(frame);
  for (const sprite of sprites) {
    const loaded = findImage(sprite.image);
    if (loaded === undefined) continue;
    const height = (sprite.size * loaded.height) / loaded.width;
    context.save();
    context.translate(sprite.at.x, sprite.at.y);
    // Pictures are drawn with y going down; a heading turns clockwise from up (11 §5.3).
    context.scale(1, -1);
    context.rotate(sprite.heading * DEGREES_TO_RADIANS);
    context.drawImage(loaded.image, -sprite.size / 2, -height / 2, sprite.size, height);
    context.restore();
  }
}
