import type { BlockCtx, BlockId, PluginApi, ThreadStartCtx } from '@rbs/plugin-api';
import type { StageService } from '../stage/services';
import memory from './memory';
import type { Turtle } from './memory';
import { turtlePicture } from './turtle-picture';
import { turtleOfStack } from './turtles';

/** A stack topped by this block has a turtle on the stage from the start, even before it moves. */
export const TURTLE_START_BLOCK = 'logic.start';

// In stage units. The picture must stay clear at 32–40 px.
const TURTLE_SIZE = 40;

// A turtle's sprite id is this and its stack's top block id, like `turtle.s1`.
const TURTLE_SPRITE = 'turtle.';

// The stacks whose turtles each stage is showing, so `reset` can take the old turtles off it.
// A block reaches the stage through its ctx and `reset` through its api; both get the same service.
const shownOnStage = new WeakMap<StageService, Set<BlockId>>();

/** The stacks whose turtles are on this stage now. */
export function shownTurtles(stage: StageService): Set<BlockId> {
  const shown = shownOnStage.get(stage) ?? new Set<BlockId>();
  shownOnStage.set(stage, shown);
  return shown;
}

/** The sprite id of a stack's turtle. */
export function turtleSpriteOf(stack: BlockId): string {
  return `${TURTLE_SPRITE}${stack}`;
}

/** The stack whose turtle a sprite is, or undefined when the sprite is no turtle. */
export function stackOfSprite(sprite: string | undefined): BlockId | undefined {
  if (sprite?.startsWith(TURTLE_SPRITE) !== true) return undefined;
  return sprite.slice(TURTLE_SPRITE.length);
}

/** Books the turtle's picture at a place, facing a heading, at a run time. */
export function showTurtleAt(
  stage: StageService,
  turtle: Turtle,
  at: number,
  pose: { x: number; y: number; heading: number },
): void {
  shownTurtles(stage).add(turtle.stack);
  stage.showSprite(at, turtleSpriteOf(turtle.stack), {
    image: turtlePicture(turtle.shell),
    at: { x: pose.x, y: pose.y },
    heading: pose.heading,
    size: TURTLE_SIZE,
    layer: 'actor',
  });
}

/** Books the turtle's picture where the turtle is now, at this thread's run time. */
export function showTurtle(ctx: Pick<BlockCtx, 'service' | 'now'>, turtle: Turtle): void {
  showTurtleAt(ctx.service<StageService>('stage'), turtle, ctx.now(), turtle);
}

/** Puts a start stack's turtle at its start place on the stage when its thread starts, unless it is already made. */
export function showStartingTurtle(ctx: ThreadStartCtx): void {
  const top = ctx.program.read().blocks[ctx.thread.stack];
  if (top?.name !== TURTLE_START_BLOCK) return;
  const stack = ctx.memory(memory).turtle;
  if (ctx.sharedMemory(memory).turtles[stack] !== undefined) return;
  showTurtle(ctx, turtleOfStack(ctx, stack));
}

/** Takes every turtle off the stage before a Play, at run time 0. */
export function hideTurtles(api: PluginApi): void {
  const stage = api.services.get<StageService>('stage');
  const shown = shownTurtles(stage);
  for (const stack of shown) stage.hideSprite(0, turtleSpriteOf(stack));
  shown.clear();
}
