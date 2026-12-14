import type { BlockCtx } from '@rbs/plugin-api';
import type { StagePoint, StageSpritesService } from '../stage/services';
import type { TurtleService } from '../turtle/services';

const HOME = { x: 0, y: 0 };

/** Where the turtle this thread drives stands (its home stack's, unless `as-thread` lent another); at home if not on the stage yet.
 * The turtle plugin knows it even inside a note, whose moves the turtle's picture shows only later. */
export function turtlePoint(ctx: BlockCtx): StagePoint {
  const turtles = ctx.service<TurtleService | undefined>('turtle');
  if (turtles !== undefined) {
    const { x, y } = turtles.read(ctx, turtles.drivenStack(ctx));
    return { x, y };
  }
  const turtle = ctx
    .service<StageSpritesService>('stage.sprites')
    .findSprite(`turtle.${ctx.thread.home}`);
  return turtle?.at ?? HOME;
}
