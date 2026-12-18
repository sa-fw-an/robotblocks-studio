import { defineBlock } from '@rbs/plugin-api';
import { setXY } from '../turtle-setting';

export default defineBlock({
  name: 'set-xy',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 0 }, y: { type: 'number', default: 0 } },
  run(ctx, { x, y }) {
    setXY(ctx, x, y);
  },
});
