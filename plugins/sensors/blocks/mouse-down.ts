import { defineBlock } from '@rbs/plugin-api';
import type { SensorsService } from '../sensor-state';

export default defineBlock({
  name: 'mouse-down',
  palette: 'sensors',
  shape: 'yes-no',
  run(ctx) {
    return ctx.service<SensorsService>('sensors').pointer()?.isDown ?? false;
  },
});
