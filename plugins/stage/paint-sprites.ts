import { DEGREES_TO_RADIANS, setStageUnits } from './paint-drawing';
import type { StageContext, StageFrame } from './paint-drawing';
import type { StageShownSprite } from './services';
import { effectLookAt, isEffectRunning } from './sprite-effects';
import { frameAt } from './sprite-frames';
import type { SpriteImage } from './sprite-frames';

/** Gives a sprite's loaded picture by its URL, or undefined while it is still loading. */
export type FindImage = (url: string) => SpriteImage | undefined;

function paintOneSprite(
  context: StageContext,
  { sprite, shownAt, effect }: StageShownSprite,
  loaded: SpriteImage,
  runTime: number,
): void {
  const look = effectLookAt(effect, runTime);
  const width = sprite.size * look.scale;
  const height = (width * loaded.height) / loaded.width;
  const image = frameAt(loaded, runTime - shownAt);
  context.save();
  context.translate(sprite.at.x, sprite.at.y + look.lift);
  // Pictures are drawn with y going down; a heading turns clockwise from up (11 §5.3).
  context.scale(1, -1);
  context.rotate(sprite.heading * DEGREES_TO_RADIANS);
  context.globalAlpha = look.opacity;
  context.drawImage(image, -width / 2, -height / 2, width, height);
  if (look.glow > 0) {
    // Adding a faint copy's light on top brightens the sprite without changing its shape.
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = look.glow;
    context.drawImage(image, -width / 2, -height / 2, width, height);
  }
  context.restore();
}

/** Paints every sprite on top of what the canvas shows, each turned to its heading, as it shows at this run time. Gives back true while an animated picture or an effect is among them. */
export function paintSpritesOnTop(
  frame: StageFrame,
  sprites: Iterable<StageShownSprite>,
  findImage: FindImage,
  runTime: number,
): boolean {
  let isAnimated = false;
  setStageUnits(frame);
  for (const shown of sprites) {
    const loaded = findImage(shown.sprite.image);
    if (loaded === undefined) continue;
    if (loaded.animation !== undefined) isAnimated = true;
    if (shown.effect !== undefined && isEffectRunning(shown.effect, runTime)) isAnimated = true;
    paintOneSprite(frame.context, shown, loaded, runTime);
  }
  return isAnimated;
}

/** Clears the sprite canvas and paints every sprite as it shows at this run time. Gives back true while an animated picture or an effect is among them. */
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
