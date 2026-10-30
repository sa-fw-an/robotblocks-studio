import { defineBlock } from '@rbs/plugin-api';
import type { MediaPicture } from '../../media/services';
import type { Camera } from '../camera';

export default defineBlock({
  name: 'camera',
  palette: 'camera',
  shape: 'value',
  gives: 'media.picture',
  // For show: a picture of what the camera sees now.
  run(ctx): MediaPicture {
    return { picture: ctx.service<Camera>('camera').snapshot() };
  },
});
