import { defineBlock } from '@rbs/plugin-api';
import { setPenColor } from '../turtle-setting';

export default defineBlock({
  name: 'set-color',
  palette: 'pen',
  shape: 'command',
  // Draws a line in another color.
  example: {
    name: 'logic.start',
    inside: {
      do: [{ name: 'turtle.set-color', slots: { color: 70 } }, { name: 'turtle.forward' }],
    },
  },
  // A number is read as a hue, so 0 is red.
  slots: { color: { type: 'stage.color', default: 0 } },
  run(ctx, { color }) {
    if (!setPenColor(ctx, color)) ctx.fail('notColor');
  },
});
