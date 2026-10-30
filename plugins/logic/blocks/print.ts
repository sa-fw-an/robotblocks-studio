import { defineBlock } from '@rbs/plugin-api';
import { valueToPrintedText } from '../values';

export default defineBlock({
  name: 'print',
  palette: 'extras',
  shape: 'command',
  slots: { value: { type: 'anything', default: 'hello' } },
  run(ctx, { value }) {
    ctx.send('logic.printed', { text: valueToPrintedText(ctx, value), thread: ctx.thread.id });
  },
});
