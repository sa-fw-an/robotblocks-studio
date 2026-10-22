import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { FIRST_PITCH } from '../pitch-names';

export default defineBlock({
  name: 'current-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  run: (ctx) => ctx.memory(musicMemory).lastPitch ?? FIRST_PITCH,
});
