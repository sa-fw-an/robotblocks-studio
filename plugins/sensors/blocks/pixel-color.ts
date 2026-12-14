import { defineBlock } from '@rbs/plugin-api';
import type { StageSpritesService } from '../../stage/services';
import type { TurtleService } from '../../turtle/services';
import type { SensorsService } from '../sensor-state';

const HOME = { x: 0, y: 0 };

export default defineBlock({
  name: 'pixel-color',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // The colour under the turtle this thread drives, as a hue; a turtle not on the stage yet is at home.
  // That is its home stack's turtle, unless `as-thread` lent it another.
  run(ctx) {
    const stack =
      ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
    const turtle = ctx.service<StageSpritesService>('stage.sprites').findSprite(`turtle.${stack}`);
    const color = ctx.service<SensorsService>('sensors').colorAt(turtle?.at ?? HOME);
    return color?.hue ?? 0;
  },
});
