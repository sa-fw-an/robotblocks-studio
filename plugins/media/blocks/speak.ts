import { defineBlock } from '@rbs/plugin-api';
import type { MediaService } from '../media-state';

export default defineBlock({
  name: 'speak',
  palette: 'media',
  shape: 'command',
  slots: { text: { type: 'text', default: 'hello' } },
  // The browser's own voice reads the text at the thread's run time, like v3's speak block.
  run(ctx, { text }) {
    ctx.service<MediaService>('media').speak(ctx.now(), text);
  },
});
