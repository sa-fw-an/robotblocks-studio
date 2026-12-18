import type { BlockCtx, BlockId } from '@rbs/plugin-api';
import type { StageDrawing, StagePen } from '../stage/services';

/** Where a turtle is and how it looks, as a copy another plugin may read. */
export type TurtleFacts = {
  x: number;
  y: number;
  // Degrees, clockwise from up.
  heading: number;
  // The pen's hue, 0 to 100, as the `color` block gives it.
  hue: number;
};

// It draws through the calling block's ctx, so a caller of `moveTo` or `setShellHue` needs stage too.
/** The `turtle` service: other threads' turtles, for ensemble's blocks, and the turtle's picture. */
export type TurtleService = {
  /** The facts of this stack's turtle. A turtle that never moved is at home; a finished thread's turtle keeps its last values. */
  read(ctx: BlockCtx, stack: BlockId): TurtleFacts;
  /** The stack whose turtle this thread drives now. */
  drivenStack(ctx: BlockCtx): BlockId;
  /** The pen and font of the turtle this thread drives, as `write` uses them, so other plugins write text the same way. */
  writing(ctx: BlockCtx): { pen: StagePen; font: string };
  /** Inside a note, keeps a drawing, like shown words, to draw once the turtle's moves before it are drawn. False outside a note, or with no move kept: then draw it now. */
  drawAfterMoves(ctx: BlockCtx, drawing: StageDrawing): boolean;
  /** From now on this thread drives the turtle of this stack. Gives back the stack it drove before, to give the turtle back. */
  drive(ctx: BlockCtx, stack: BlockId): BlockId;
  /** Moves this stack's turtle to x and y at this thread's run time, drawing a line if its pen is down. */
  moveTo(ctx: BlockCtx, stack: BlockId, x: number, y: number): void;
  /** Gives the picture of the turtle this thread drives the shell colour nearest this hue (0 to 100). */
  setShellHue(ctx: BlockCtx, hue: number): void;
  /** The stage sprite id of this stack's turtle, like `turtle.s1`. */
  spriteId(stack: BlockId): string;
  /** The stack whose turtle this stage sprite is, or undefined when the sprite is no turtle. */
  stackOfSprite(sprite: string | undefined): BlockId | undefined;
  /** The picture the stage shows for the turtle with this number, as an image URL, like the tour's turtle slide. */
  picture(turtleNumber: number): string;
};
