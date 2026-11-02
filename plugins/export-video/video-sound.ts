import type { Booking, ExportCtx } from '@rbs/plugin-api';
import type { RenderedSound, SoundRenderService } from '../sound/services';

// The sound track's samples a second, as in the WAV export.
const SAMPLE_RATE = 44100;
// The sound plugin always renders left and right.
const CHANNEL_COUNT = 2;

/** The video's sound, played offline by the sound plugin as the WAV export plays it (07 §13.2). Undefined when the video must be silent. */
export async function renderVideoSound(
  ctx: ExportCtx,
  bookings: readonly Booking[],
  seconds: number,
): Promise<RenderedSound | undefined> {
  const renderer = ctx.api.services.find<SoundRenderService>('sound.render');
  if (renderer === undefined) return undefined;
  const { canEncodeAudio } = await import('mediabunny');
  // Some browsers can make H.264 pictures but not AAC sound; a silent video is better than none.
  const canWriteSound = await canEncodeAudio('aac', {
    numberOfChannels: CHANNEL_COUNT,
    sampleRate: SAMPLE_RATE,
  });
  if (!canWriteSound) return undefined;
  return renderer.renderOffline(bookings, seconds, SAMPLE_RATE);
}
