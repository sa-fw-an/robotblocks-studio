import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import memory from '../memory';
import { showTurtle } from '../sprites';
import { findTurtle, makeTurtleAtHome } from '../turtles';

export default defineBlock({
  name: 'clear',
  palette: 'graphics',
  shape: 'command',
  // Clears this turtle's drawing, and it goes home with a fresh pen. Other turtles' drawings stay.
  run(ctx) {
    const turtle = findTurtle(ctx);
    Object.assign(turtle, makeTurtleAtHome(turtle.stack, turtle.number));
    // This turtle's moves kept earlier in this note would draw after the clear, so they go too.
    const modes = ctx.memory(memory);
    modes.noteSteps = modes.noteSteps.filter((step) => step.stack !== turtle.stack);
    ctx.service<StageService>('stage').draw(ctx.now(), { kind: 'clear', owner: turtle.stack });
    showTurtle(ctx, turtle);
  },
});
