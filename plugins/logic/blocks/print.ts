import { defineBlock } from '@rbs/plugin-api';
import { valueToText } from '../values';

export default defineBlock({
  name: 'print',
  palette: 'extras',
  shape: 'command',
  slots: { value: { type: 'anything', default: 'hello' } },
  run(ctx, { value }) {
    ctx.send('logic.printed', { text: valueToText(value), thread: ctx.thread.id });
  },
});
