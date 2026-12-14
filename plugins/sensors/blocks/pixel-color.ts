import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';
import { turtlePoint } from '../turtle-point';

export default defineBlock({
  name: 'pixel-color',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // The colour under the turtle this thread drives, as a hue.
  run(ctx) {
    const color = ctx.service<SensorsService>('sensors').colorAt(turtlePoint(ctx));
    return color?.hue ?? 0;
  },
});
