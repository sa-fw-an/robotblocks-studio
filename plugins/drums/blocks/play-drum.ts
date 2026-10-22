import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { findInstrument } from '../kit';

export default defineBlock({
  name: 'play-drum',
  palette: 'drum',
  shape: 'command',
  slots: { drum: { type: 'drums.drum', default: 'kick', pickerOptions: { list: 'drums' } } },
  belongsInside: ['music.note'],
  *run(ctx, { drum }) {
    const music = ctx.service<MusicService>('music');
    yield* music.playDrum(ctx, findInstrument(ctx, drum));
  },
});
