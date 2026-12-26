import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import type { MediaService } from '../media-state';

// The volume a sound file plays at, the same 0 to 100 numbers the volume blocks use.
const FILE_VOLUME = 50;
// A hit's length only matters for a stolen voice; a sound file always plays to its end.
const FILE_LENGTH = 1;

export default defineBlock({
  name: 'play-sound-file',
  palette: 'media',
  shape: 'command',
  slots: { file: { type: 'file', default: { asset: '' }, options: { kind: 'audio' } } },
  // Booked on the sound clock like a drum, so it plays in time with the notes.
  run(ctx, { file }) {
    const instrument = ctx.service<MediaService>('media').soundOf(file);
    if (instrument === undefined) return ctx.fail('missingFile');
    if (instrument === '') return;
    const sound = ctx.service<SoundService | undefined>('sound');
    if (sound === undefined) return ctx.fail('needsPlugin', { plugin: 'sound' });
    // The channel starts with the thread's id, so the Oscilloscope shows the file on this turtle's wave.
    const channel = `${String(ctx.thread.id)}/${instrument}`;
    const hit = { channel, instrument, at: ctx.now(), length: FILE_LENGTH, volume: FILE_VOLUME };
    const mixVolume = ctx.service<MusicService | undefined>('music')?.mixVolume(ctx);
    sound.hit(mixVolume === undefined ? hit : { ...hit, mixVolume });
  },
});
