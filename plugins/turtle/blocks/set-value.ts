import { defineBlock } from '@rbs/plugin-api';
import { DRAWING_KEYS, fontIn, isDrawingKey, numberIn, setNumberKey } from '../turtle-keys';
import { setPenColor } from '../turtle-setting';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-value',
  palette: 'graphics',
  shape: 'command',
  slots: {
    key: { type: 'dropdown', default: 'x', options: [...DRAWING_KEYS] },
    value: { type: 'anything', default: 0 },
  },
  // Does what the set block of that key does, like `set-xy` for x.
  run(ctx, { key, value }) {
    if (!isDrawingKey(key)) return ctx.fail('notTurtleKey', { key });
    if (key === 'color') {
      if (!setPenColor(ctx, value)) ctx.fail('notColor');
      return;
    }
    if (key === 'font') {
      findTurtle(ctx).font = fontIn(ctx, value);
      return;
    }
    setNumberKey(ctx, key, numberIn(ctx, value));
  },
});
