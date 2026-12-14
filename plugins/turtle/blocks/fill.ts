import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import memory from '../memory';
import { isInNote, keepNoteFill } from '../note-steps';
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
    if (modes.fillParts !== null) return yield* ctx.runMouth('do');
    modes.fillParts = [];
    const signal = yield* ctx.runMouth('do');
    // A part with fewer corners is only a line, so there is nothing to fill.
    const parts = modes.fillParts.filter((part) => part.length >= FEWEST_CORNERS);
    modes.fillParts = null;
    if (parts.length === 0) return signal;
    const turtle = findTurtle(ctx);
    const { color, translucency } = penOf(turtle);
    // Inside a note the outline grows across the note, so the shape is filled once it is whole.
    if (isInNote(ctx) && keepNoteFill(ctx, { parts, color, translucency })) return signal;
    const fill = { kind: 'fill', parts, color, translucency, owner: turtle.stack } as const;
    ctx.service<StageService>('stage').draw(ctx.now(), fill);
    return signal;
  },
});
