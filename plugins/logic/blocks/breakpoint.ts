import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'breakpoint',
  palette: 'extras',
  shape: 'command',
  run(ctx) {
    ctx.pause();
  },
});
