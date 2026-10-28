import { defineBlock } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import type { MediaService } from '../media-state';

export default defineBlock({
  name: 'stop-sound-file',
  palette: 'media',
  shape: 'command',
  // v3's stop play block: every sound file playing now stops, whichever turtle started it.
  run(ctx) {
    const sound = ctx.service<SoundService | undefined>('sound');
    if (sound === undefined) return;
    for (const instrument of ctx.service<MediaService>('media').listSounds()) {
      sound.stopInstrument(instrument, ctx.now());
    }
  },
});
