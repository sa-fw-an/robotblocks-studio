import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'answer',
  palette: 'sensors',
  shape: 'value',
  gives: 'anything',
  run(ctx) {
    return ctx.memory(memory).answer;
  },
});
