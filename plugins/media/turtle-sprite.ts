import type { BlockCtx } from '@rbs/plugin-api';
import type { StageSprite, StageSpritesService } from '../stage/services';

// A turtle that hasn't moved yet is at home, facing up (11 §5.3).
export const HOME = { at: { x: 0, y: 0 }, heading: 0 };

/** The sprite id of this thread's turtle: `turtle.` and its home stack's top block id (11 §6.3). */
export function turtleSpriteId(ctx: BlockCtx): string {
  return `turtle.${ctx.thread.home}`;
}

/** Where this thread's turtle is and which way it faces, as the stage last booked it. */
export function findTurtle(ctx: BlockCtx): Pick<StageSprite, 'at' | 'heading'> {
  const sprite = ctx.service<StageSpritesService>('stage.sprites').findSprite(turtleSpriteId(ctx));
  return sprite === undefined ? HOME : { at: sprite.at, heading: sprite.heading };
}
