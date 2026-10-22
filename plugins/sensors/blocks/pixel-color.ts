import { defineBlock } from '@rbs/plugin-api';
import type { StageSpritesService } from '../../stage/services';
import type { SensorsService } from '../sensor-state';

const HOME = { x: 0, y: 0 };

export default defineBlock({
  name: 'pixel-color',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // Like v3, the colour under this thread's turtle, as a hue; a turtle not on the stage yet is at home.
  run(ctx) {
    const turtle = ctx
      .service<StageSpritesService>('stage.sprites')
      .findSprite(`turtle.${ctx.thread.stack}`);
    const color = ctx.service<SensorsService>('sensors').colorAt(turtle?.at ?? HOME);
    return color?.hue ?? 0;
  },
});
