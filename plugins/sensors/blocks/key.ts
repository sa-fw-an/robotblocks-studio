import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';

export default defineBlock({
  name: 'key',
  palette: 'sensors',
  readsKeys: true,
  shape: 'value',
  gives: 'text',
  run(ctx) {
    return ctx.service<SensorsService>('sensors').lastKey();
  },
});
