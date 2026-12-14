import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import { drawAfterNoteMoves } from '../note-steps';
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
    const words = {
      kind: 'text',
      at: { x: turtle.x, y: turtle.y },
      text,
      heading: turtle.heading,
      font: turtle.font,
      size,
      pen: penOf(turtle),
      owner: turtle.stack,
    } as const;
    // Inside a note the turtle gets to its place across the note, so the words wait for it.
    if (!drawAfterNoteMoves(ctx, words)) ctx.service<StageService>('stage').draw(ctx.now(), words);
  },
});
