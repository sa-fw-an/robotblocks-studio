import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import memory from '../memory';
import { findTurtle, penOf } from '../turtles';

const FEWEST_CORNERS = 3;

export default defineBlock({
  name: 'fill',
  palette: 'pen',
  shape: 'holder',
  // Draws two sides of a square; fill closes the shape and fills it, so a triangle shows.
  example: {
    name: 'turtle.fill',
    inside: {
      do: [{ name: 'turtle.forward' }, { name: 'turtle.right' }, { name: 'turtle.forward' }],
    },
  },
  mouths: ['do'],
  *run(ctx) {
    const modes = ctx.memory(memory);
    // A fill inside a fill adds to the outer shape.
    if (modes.fillPoints !== null) return yield* ctx.runMouth('do');
    modes.fillPoints = [];
    const signal = yield* ctx.runMouth('do');
    const corners = modes.fillPoints;
    modes.fillPoints = null;
    // With the pen up nothing was drawn, so there is nothing to fill.
    if (corners.length < FEWEST_CORNERS) return signal;
    const turtle = findTurtle(ctx);
    const { color, translucency } = penOf(turtle);
    ctx.service<StageService>('stage').draw(ctx.now(), {
      kind: 'fill',
      points: corners,
      color,
      translucency,
      owner: turtle.stack,
    });
    return signal;
  },
});
