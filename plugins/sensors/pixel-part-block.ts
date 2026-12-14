import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from './sensor-state';
import { turtlePoint } from './turtle-point';

// The screen gives each part from 0 to 255; the blocks give it from 0 to 100, like the pen's.
const SCREEN_PART_MAX = 255;
const PART_MAX = 100;

/** A Value block that gives one part of the colour under the turtle this thread drives, from 0 to 100. */
export function makePixelPartBlock(name: string, part: 'red' | 'green' | 'blue') {
  return defineBlock({
    name,
    palette: 'sensors',
    shape: 'value',
    gives: 'number',
    run(ctx) {
      const rgb = ctx.service<SensorsService>('sensors').rgbAt(turtlePoint(ctx));
      if (rgb === undefined) return 0;
      return Math.floor((rgb[part] * PART_MAX) / SCREEN_PART_MAX);
    },
  });
}
