import type { BlockCtx, PluginApi } from '@rbs/plugin-api';
import type { StageService } from '../stage/services';
import type { Turtle } from './memory';
import { turtlePicture } from './turtle-picture';

// In stage units. The picture must stay clear at 32–40 px (11 §5.3).
const TURTLE_SIZE = 40;

// The sprite ids each stage is showing, so `reset` can take the old turtles off it (11 §5.3).
// A block reaches the stage through its ctx and `reset` through its api; both get the same service.
const shownOnStage = new WeakMap<StageService, Set<string>>();

function shownSprites(stage: StageService): Set<string> {
  const shown = shownOnStage.get(stage) ?? new Set<string>();
  shownOnStage.set(stage, shown);
  return shown;
}

/** Books the turtle's picture where the turtle is now, at this thread's run time (07 §5). */
export function showTurtle(ctx: BlockCtx, turtle: Turtle): void {
  const stage = ctx.service<StageService>('stage');
  const id = `turtle.${turtle.stack}`;
  shownSprites(stage).add(id);
  stage.showSprite(ctx.now(), id, {
    image: turtlePicture(turtle.number),
    at: { x: turtle.x, y: turtle.y },
    heading: turtle.heading,
    size: TURTLE_SIZE,
  });
}

/** Takes every turtle off the stage before a Play, at run time 0. */
export function hideTurtles(api: PluginApi): void {
  const stage = api.services.get<StageService>('stage');
  const shown = shownSprites(stage);
  for (const id of shown) stage.hideSprite(0, id);
  shown.clear();
}
