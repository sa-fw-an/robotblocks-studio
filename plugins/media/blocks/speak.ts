import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import type { MediaService } from '../media-state';

export default defineBlock({
  name: 'speak',
  palette: 'media',
  shape: 'command',
  slots: { text: { type: 'text', default: 'hello' } },
  // The browser's own voice reads the text at the thread's run time. A muted Start's stack keeps quiet.
  run(ctx, { text }) {
    const music = ctx.service<MusicService | undefined>('music');
    if (music?.isSilent(ctx) === true) return;
    ctx.service<MediaService>('media').speak(ctx.now(), text, music?.mixVolume(ctx));
  },
});
