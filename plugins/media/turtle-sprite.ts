import type { BlockCtx, BlockId } from '@rbs/plugin-api';
import type { StageSprite } from '../stage/services';
import type { TurtleService } from '../turtle/services';

// A turtle that hasn't moved yet is at home, facing up.
const HOME = { at: { x: 0, y: 0 }, heading: 0 };

/** The stack whose turtle this thread drives: its home stack, unless `as-thread` lent it another. */
export function drivenStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
}

/** The sprite id of the turtle this thread drives, or undefined with the turtle plugin off. */
export function turtleSpriteId(ctx: BlockCtx): string | undefined {
  const turtles = ctx.service<TurtleService | undefined>('turtle');
  return turtles?.spriteId(turtles.drivenStack(ctx));
}

/** Where this thread's turtle is and which way it faces, even inside a note, whose moves its picture
 * shows only later. At home with the turtle plugin off. */
export function findTurtle(ctx: BlockCtx): Pick<StageSprite, 'at' | 'heading'> {
  const turtles = ctx.service<TurtleService | undefined>('turtle');
  if (turtles === undefined) return HOME;
  const { x, y, heading } = turtles.read(ctx, turtles.drivenStack(ctx));
  return { at: { x, y }, heading };
}
