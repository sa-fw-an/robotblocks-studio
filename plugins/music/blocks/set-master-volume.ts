import { defineBlock } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { VOLUME_SLOT } from '../block-slots';
import musicMemory from '../memory';

export default defineBlock({
  name: 'set-master-volume',
  palette: 'volume',
  shape: 'command',
  slots: { volume: VOLUME_SLOT },
  // Changes the volume of every sound, from this thread's time on.
  run(ctx, { volume }) {
    ctx.service<SoundService>('sound').setMasterVolume(volume, ctx.now());
    ctx.sharedMemory(musicMemory).masterVolume = volume;
  },
});
