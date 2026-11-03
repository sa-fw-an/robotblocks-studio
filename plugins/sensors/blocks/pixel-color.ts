import { defineBlock } from '@rbs/plugin-api';
import type { StageSpritesService } from '../../stage/services';
import type { SensorsService } from '../sensor-state';

const HOME = { x: 0, y: 0 };

export default defineBlock({
  name: 'pixel-color',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // The colour under this thread's turtle, as a hue; a turtle not on the stage yet is at home.
  // The turtle belongs to the thread's home stack, so an action started by listen reads its listener's turtle.
  run(ctx) {
    const turtle = ctx
      .service<StageSpritesService>('stage.sprites')
      .findSprite(`turtle.${ctx.thread.home}`);
    const color = ctx.service<SensorsService>('sensors').colorAt(turtle?.at ?? HOME);
    return color?.hue ?? 0;
  },
});
