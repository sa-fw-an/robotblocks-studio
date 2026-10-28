import type { BlockCtx } from '@rbs/plugin-api';
import type { StageService } from '../stage/services';
import { findTurtle, penOf } from './turtles';

// v3 gives each part from 0 to 100, not 0 to 255 (SensorsBlocks.js, GetColorComponentBlock).
const CHANNEL_STEPS_PER_PERCENT = 2.55;

/** How much red, green or blue is in this thread's pen colour, 0 to 100, like v3's red, green and blue blocks. */
export function penColorPart(ctx: BlockCtx, part: 'red' | 'green' | 'blue'): number {
  const rgb = ctx.service<StageService>('stage').colorToRgb(penOf(findTurtle(ctx)).color);
  return Math.floor(rgb[part] / CHANNEL_STEPS_PER_PERCENT);
}
