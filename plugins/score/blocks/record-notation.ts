import { defineBlock } from '@rbs/plugin-api';
import { RECORDING_STARTED } from '../heard-run';

export default defineBlock({
  name: 'record-notation',
  palette: 'logic.extras',
  shape: 'command',
  run(ctx) {
    ctx.send(RECORDING_STARTED, { thread: ctx.thread.id });
  },
});
