import type { StagePoint } from './services';
import { moveSprite } from './stage-picture';
import type { StagePicture } from './stage-picture';

// In stage units. A press must move this far before the sprite follows it, so a shaky tap is still a click.
const DRAG_START_DISTANCE = 10;

/** A sprite the pointer is holding down, and how far from the sprite's middle it was grabbed. */
export type SpriteDrag = {
  sprite: string;
  pressedAt: StagePoint;
  offset: StagePoint;
  isMoving: boolean;
};

/** Grabs a shown sprite at a stage point. Undefined when the sprite is not on the stage. */
export function grabSprite(
  picture: StagePicture,
  sprite: string,
  at: StagePoint,
): SpriteDrag | undefined {
  const shown = picture.sprites.get(sprite);
  if (shown === undefined) return undefined;
  const offset = { x: shown.at.x - at.x, y: shown.at.y - at.y };
  return { sprite, pressedAt: at, offset, isMoving: false };
}

/** The pointer moved while holding a sprite: once it has gone far enough, the sprite follows it. */
export function dragSprite(picture: StagePicture, drag: SpriteDrag, at: StagePoint): void {
  const distance = Math.hypot(at.x - drag.pressedAt.x, at.y - drag.pressedAt.y);
  if (!drag.isMoving && distance < DRAG_START_DISTANCE) return;
  drag.isMoving = true;
  moveSprite(picture, drag.sprite, { x: at.x + drag.offset.x, y: at.y + drag.offset.y });
}
