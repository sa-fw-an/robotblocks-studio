import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';

export default defineBlock({
  name: 'key-code',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // Like v3's keyboard block: reading the code uses it up, so the next read is 0 until a key is pressed again.
  run(ctx) {
    return ctx.service<SensorsService>('sensors').takeKeyCode();
  },
});
