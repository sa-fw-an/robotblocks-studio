import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import { findTurtle, penOf } from '../turtles';

export default defineBlock({
  name: 'write',
  palette: 'pen',
  shape: 'command',
  slots: {
    text: { type: 'text', default: 'hello' },
    size: { type: 'number', default: 24, rules: { more: 0 }, quickPicks: [12, 24, 48] },
  },
  run(ctx, { text, size }) {
    const turtle = findTurtle(ctx);
    ctx.service<StageService>('stage').draw(ctx.now(), {
      kind: 'text',
      at: { x: turtle.x, y: turtle.y },
      text,
      heading: turtle.heading,
      font: turtle.font,
      size,
      pen: penOf(turtle),
      owner: turtle.stack,
    });
  },
});
