import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { DRUM_SLOT, findInstrument } from '../kit';

export default defineBlock({
  name: 'play-drum',
  palette: 'drum',
  shape: 'command',
  // A kick and a snare in one note play together.
  example: {
    name: 'music.note',
    inside: {
      do: [{ name: 'drums.play-drum' }, { name: 'drums.play-drum', slots: { drum: 'snare' } }],
    },
  },
  slots: { drum: DRUM_SLOT },
  belongsInside: ['music.note'],
  *run(ctx, { drum }) {
    const music = ctx.service<MusicService>('music');
    yield* music.playDrum(ctx, findInstrument(ctx, drum));
  },
});
