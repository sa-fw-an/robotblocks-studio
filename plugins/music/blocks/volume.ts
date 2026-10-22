import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'volume',
  palette: 'volume',
  shape: 'value',
  gives: 'number',
  // v3's "master volume": the volume `set-master-volume` gave every sound, 0 to 100; 100 until one runs.
  run: (ctx) => ctx.sharedMemory(musicMemory).masterVolume,
});
