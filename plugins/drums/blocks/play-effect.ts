import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { findInstrument } from '../kit';

export default defineBlock({
  name: 'play-effect',
  palette: 'drum',
  shape: 'command',
  slots: { effect: { type: 'drums.drum', default: 'clang', pickerOptions: { list: 'effects' } } },
  belongsInside: ['music.note'],
  *run(ctx, { effect }) {
    const music = ctx.service<MusicService>('music');
    yield* music.playDrum(ctx, findInstrument(ctx, effect));
  },
});
