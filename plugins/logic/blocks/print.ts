import { defineBlock } from '@rbs/plugin-api';
import { valueToPrintedText } from '../values';

export default defineBlock({
  name: 'print',
  palette: 'extras',
  shape: 'command',
  // Prints 5.
  example: {
    name: 'logic.print',
    plugged: { value: { name: 'logic.plus', slots: { left: 2, right: 3 } } },
  },
  slots: { value: { type: 'anything', default: 'hello' } },
  run(ctx, { value }) {
    ctx.send('logic.printed', {
      text: valueToPrintedText(ctx, value),
      thread: ctx.thread.id,
      block: ctx.block,
    });
  },
});
