import { defineBlock } from '@rbs/plugin-api';
import type { MusicService, PlayedSoFar } from '../../music/services';
import { DRAWING_KEYS, isDrawingKey, isMusicKey, MUSIC_KEYS, readDrawingKey } from '../turtle-keys';
import type { MusicKey } from '../turtle-keys';
import { findTurtle } from '../turtles';

function readMusicKey(played: PlayedSoFar, key: MusicKey) {
  if (key === 'notes-played') return played.wholeNotesPlayed;
  if (key === 'note-value') return played.noteValue;
  return played.pitchNumber;
}

export default defineBlock({
  name: 'get-value',
  palette: 'graphics',
  shape: 'value',
  gives: 'anything',
  slots: {
    key: { type: 'dropdown', default: 'x', options: [...DRAWING_KEYS, ...MUSIC_KEYS] },
  },
  run(ctx, { key }) {
    if (isDrawingKey(key)) return readDrawingKey(findTurtle(ctx), key);
    if (!isMusicKey(key)) return ctx.fail('notTurtleKey', { key });
    // This thread is running, so music always has what it played while music is on.
    const music = ctx.service<MusicService | undefined>('music');
    const played =
      music?.readPlayed(ctx, ctx.thread.id) ?? ctx.fail('needsPlugin', { plugin: 'music' });
    return readMusicKey(played, key);
  },
});
