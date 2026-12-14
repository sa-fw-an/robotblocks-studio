import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import type { StagePoint, StageSpritesService } from '../../stage/services';
import type { TurtleService } from '../../turtle/services';
import type { SensorsService } from '../sensor-state';

const HOME = { x: 0, y: 0 };

// The turtle plugin knows where the turtle is now, even inside a note, whose moves its picture shows later.
// Without it, the turtle's picture; a turtle not on the stage yet is at home.
function turtlePlace(ctx: BlockCtx): StagePoint {
  const turtles = ctx.service<TurtleService | undefined>('turtle');
  if (turtles !== undefined) {
    const { x, y } = turtles.read(ctx, turtles.drivenStack(ctx));
    return { x, y };
  }
  const sprites = ctx.service<StageSpritesService>('stage.sprites');
  return sprites.findSprite(`turtle.${ctx.thread.home}`)?.at ?? HOME;
}

export default defineBlock({
  name: 'pixel-color',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // The colour under this thread's turtle, as a hue.
  // The turtle belongs to the thread's home stack, so an action started by listen reads its listener's turtle.
  run(ctx) {
    const color = ctx.service<SensorsService>('sensors').colorAt(turtlePlace(ctx));
    return color?.hue ?? 0;
  },
});
