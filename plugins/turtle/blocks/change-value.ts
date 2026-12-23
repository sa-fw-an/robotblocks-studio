import { defineBlock } from '@rbs/plugin-api';
import { isNumberKey, NUMBER_KEYS, numberIn, readDrawingKey, setNumberKey } from '../turtle-keys';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'change-value',
  palette: 'graphics',
  shape: 'command',
  // Draws a square whose sides get thicker.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        {
          name: 'logic.repeat',
          inside: {
            do: [
              { name: 'turtle.forward' },
              { name: 'turtle.right' },
              { name: 'turtle.change-value', slots: { key: 'pen-size', by: 5 } },
            ],
          },
        },
      ],
    },
  },
  slots: {
    key: { type: 'dropdown', default: 'x', options: [...NUMBER_KEYS] },
    by: { type: 'number', default: 10, quickPicks: [-10, -1, 1, 10] },
  },
  // Adds to the value, then does what `set-value` does with the answer.
  run(ctx, { key, by }) {
    if (!isNumberKey(key)) return ctx.fail('notTurtleKey', { key });
    const current = numberIn(ctx, readDrawingKey(findTurtle(ctx), key));
    setNumberKey(ctx, key, current + by);
  },
});
