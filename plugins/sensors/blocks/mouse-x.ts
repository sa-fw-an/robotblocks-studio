import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';

export default defineBlock({
  name: 'mouse-x',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    return ctx.service<SensorsService>('sensors').pointer()?.at.x ?? 0;
  },
});
