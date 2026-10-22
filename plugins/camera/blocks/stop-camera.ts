import { defineBlock } from '@rbs/plugin-api';
import type { Camera } from '../camera';

export default defineBlock({
  name: 'stop-camera',
  palette: 'camera',
  shape: 'command',
  // v3's stop media block: lets go of the camera, so its light goes off.
  run(ctx) {
    ctx.service<Camera>('camera').close();
  },
});
