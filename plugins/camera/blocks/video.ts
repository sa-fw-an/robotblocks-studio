import { defineBlock } from '@rbs/plugin-api';
import type { MediaPicture } from '../../media/services';
import type { Camera } from '../camera';

export default defineBlock({
  name: 'video',
  palette: 'camera',
  shape: 'value',
  gives: 'media.picture',
  // A new picture each time it runs, so `show` in a loop plays it.
  run(ctx): MediaPicture {
    return { picture: ctx.service<Camera>('camera').snapshot() };
  },
});
