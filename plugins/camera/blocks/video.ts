import { defineBlock } from '@rbs/plugin-api';
import type { MediaPicture } from '../../media/services';
import type { Camera } from '../camera';

export default defineBlock({
  name: 'video',
  palette: 'camera',
  shape: 'value',
  gives: 'media.picture',
  // v3's video block shows live video; ours gives a new picture each time, so `show` in a loop plays it.
  run(ctx): MediaPicture {
    return { picture: ctx.service<Camera>('camera').snapshot() };
  },
});
