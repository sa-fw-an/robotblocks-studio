import type { BlockCtx, BlockId } from '@rbs/plugin-api';
import type { StageSprite, StageSpritesService } from '../stage/services';
import type { TurtleService } from '../turtle/services';

// A turtle that hasn't moved yet is at home, facing up.
const HOME = { at: { x: 0, y: 0 }, heading: 0 };

/** The stack whose turtle this thread drives: its home stack, unless `as-thread` lent it another. */
function drivenStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
}

/** The sprite id of the turtle this thread drives: `turtle.` and that stack's top block id. */
export function turtleSpriteId(ctx: BlockCtx): string {
  return `turtle.${drivenStack(ctx)}`;
}

/** Where this thread's turtle is and which way it faces, as the stage last booked it. */
export function findTurtle(ctx: BlockCtx): Pick<StageSprite, 'at' | 'heading'> {
  const sprite = ctx.service<StageSpritesService>('stage.sprites').findSprite(turtleSpriteId(ctx));
  return sprite === undefined ? HOME : { at: sprite.at, heading: sprite.heading };
}
