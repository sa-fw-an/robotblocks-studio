import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { findInstrument } from '../kit';

// Volumes are 0 to 100, like music's volume blocks; 50 is a thread's volume until a block changes it.
const DEFAULT_DRUM_VOLUME = 50;

export default defineBlock({
  name: 'set-drum-volume',
  palette: 'drum',
  shape: 'command',
  slots: {
    drum: { type: 'drums.drum', default: 'kick', pickerOptions: { list: 'drums' } },
    volume: {
      type: 'number',
      default: DEFAULT_DRUM_VOLUME,
      rules: { min: 0, max: 100 },
      quickPicks: [5, 15, 25, 40, 50, 65, 80, 100],
      whenBroken: 'fix',
    },
  },
  run(ctx, { drum, volume }) {
    const music = ctx.service<MusicService>('music');
    music.setDrumVolume(ctx, findInstrument(ctx, drum), volume);
  },
});
