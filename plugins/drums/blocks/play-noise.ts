import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { NOISES, findInstrument } from '../kit';

export default defineBlock({
  name: 'play-noise',
  palette: 'drum',
  shape: 'command',
  slots: {
    noise: {
      type: 'dropdown',
      default: 'white-noise',
      options: NOISES.map((noise) => noise.id),
    },
  },
  belongsInside: ['music.note'],
  // Noise has no pitch, so music adds it to the note the way it adds a drum (11 §5.6).
  *run(ctx, { noise }) {
    const music = ctx.service<MusicService>('music');
    yield* music.playDrum(ctx, findInstrument(ctx, noise, NOISES));
  },
});
