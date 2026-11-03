import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import memory from '../memory';
import { findTurtle } from '../turtles';

const FEWEST_CORNERS = 3;

export default defineBlock({
  name: 'fill',
  palette: 'pen',
  shape: 'holder',
  // Draws a filled triangle.
  example: {
    name: 'turtle.fill',
    inside: {
      do: [
        {
          name: 'logic.repeat',
          slots: { times: 3 },
          inside: {
            do: [
              { name: 'turtle.forward', slots: { steps: 100 } },
              { name: 'turtle.right', slots: { degrees: 120 } },
            ],
          },
        },
      ],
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
    // With the pen up nothing was drawn, so there is nothing to fill (11 §9).
    if (corners.length < FEWEST_CORNERS) return signal;
    const turtle = findTurtle(ctx);
    ctx.service<StageService>('stage').draw(ctx.now(), {
      kind: 'fill',
      points: corners,
      color: { hue: turtle.hue, shade: turtle.shade, grey: turtle.grey },
      translucency: turtle.translucency,
    });
    return signal;
  },
});
