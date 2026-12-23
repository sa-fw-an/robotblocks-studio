import { defineBlock } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import musicMemory from '../memory';
import { changedVolume } from '../note-plan';

export default defineBlock({
  name: 'change-master-volume',
  palette: 'volume',
  shape: 'command',
  slots: { by: { type: 'number', default: 10, quickPicks: [-10, -1, 1, 10] } },
  // Adds to the volume `set-master-volume` sets, which stays from 0 to 100.
  run(ctx, { by }) {
    const shared = ctx.sharedMemory(musicMemory);
    shared.masterVolume = changedVolume(shared.masterVolume, by);
    ctx.service<SoundService>('sound').setMasterVolume(shared.masterVolume, ctx.now());
  },
});
