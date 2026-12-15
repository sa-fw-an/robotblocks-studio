import memory from './memory';
import { moveTurtle } from './moving';
import { drawAfterNoteMoves } from './note-steps';
import type { TurtleService } from './services';
import { showTurtle, stackOfSprite, turtleSpriteOf } from './sprites';
import { turtlePicture } from './turtle-picture';
import { findTurtle, HUE_STEP_PER_TURTLE, PEN_COLORS, penOf, turtleOfStack } from './turtles';
import { wrapIntoRange } from './wrap-into-range';

const HUE_TURN = 100;

/** The `turtle` service. It reads and changes turtles only through each block's ctx, so it holds nothing itself. */
export const turtleService: TurtleService = {
  read(ctx, stack) {
    const { x, y, heading, hue } = turtleOfStack(ctx, stack);
    return { x, y, heading, hue };
  },
  drivenStack: (ctx) => ctx.memory(memory).turtle,
  writing(ctx) {
    const turtle = findTurtle(ctx);
    return { pen: penOf(turtle), font: turtle.font };
  },
  drawAfterMoves: drawAfterNoteMoves,
  drive(ctx, stack) {
    const modes = ctx.memory(memory);
    const before = modes.turtle;
    modes.turtle = stack;
    return before;
  },
  moveTo(ctx, stack, x, y) {
    const turtle = turtleOfStack(ctx, stack);
    moveTurtle(ctx, turtle, [{ dx: x - turtle.x, dy: y - turtle.y }]);
  },
  setShellHue(ctx, hue) {
    // The shell colours follow the pen hues of turtles 0 to 9: hue 0, 10, 20… 90.
    const turtle = findTurtle(ctx);
    const step = Math.round(wrapIntoRange(hue, 0, HUE_TURN) / HUE_STEP_PER_TURTLE);
    turtle.shell = step % PEN_COLORS;
    showTurtle(ctx, turtle);
  },
  spriteId: turtleSpriteOf,
  stackOfSprite,
  picture: turtlePicture,
};
