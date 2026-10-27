import { defineBlock } from '@rbs/plugin-api';
import type { MediaService } from '../media-state';

export default defineBlock({
  name: 'image',
  palette: 'media',
  shape: 'value',
  gives: 'media.picture',
  // No file chosen gives no picture, like v3's empty media block, so a converted example still runs.
  slots: { file: { type: 'file', default: '', options: { kind: 'image' } } },
  run(ctx, { file }) {
    const picture = ctx.service<MediaService>('media').pictureOf(file);
    if (picture === undefined) return ctx.fail('missingFile');
    return picture;
  },
});
