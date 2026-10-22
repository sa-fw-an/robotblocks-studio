import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import { showTurtle } from '../sprites';
import { findTurtle, makeTurtleAtHome } from '../turtles';

export default defineBlock({
  name: 'clear',
  palette: 'graphics',
  shape: 'command',
  // Like v3: clears the drawing, and this turtle goes home with a fresh pen.
  run(ctx) {
    const turtle = findTurtle(ctx);
    Object.assign(turtle, makeTurtleAtHome(turtle.stack, turtle.number));
    ctx.service<StageService>('stage').draw(ctx.now(), { kind: 'clear' });
    showTurtle(ctx, turtle);
  },
});
