import type { BlockCtx } from '@rbs/plugin-api';
import type { StagePoint, StageSpritesService } from '../stage/services';
import type { TurtleService } from '../turtle/services';

const HOME = { x: 0, y: 0 };

// That is its home stack's turtle, unless `as-thread` lent it another.
/** Where the turtle this thread drives stands; a turtle not on the stage yet is at home. */
export function turtlePoint(ctx: BlockCtx): StagePoint {
  const stack =
    ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
  const turtle = ctx.service<StageSpritesService>('stage.sprites').findSprite(`turtle.${stack}`);
  return turtle?.at ?? HOME;
}
