import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';

export default defineBlock({
  name: 'weighted-partials',
  palette: 'music.tone',
  shape: 'holder',
  mouths: ['do'],
  // The partial blocks inside say how loud each harmonic is in the notes after them, on any synth.
  *run(ctx) {
    return yield* ctx.service<MusicService>('music').playWithPartials(ctx);
  },
});
