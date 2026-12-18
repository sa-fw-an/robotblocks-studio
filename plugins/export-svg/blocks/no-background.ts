import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'no-background',
  palette: 'logic.extras',
  shape: 'command',
  run(ctx) {
    ctx.sharedMemory(memory).hasBackground = false;
  },
});
