import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';

export default defineBlock({
  name: 'key-code',
  palette: 'sensors',
  readsKeys: true,
  shape: 'value',
  gives: 'number',
  // Reading the code uses it up, so the next read is 0 until a key is pressed again.
  run(ctx) {
    return ctx.service<SensorsService>('sensors').takeKeyCode();
  },
});
