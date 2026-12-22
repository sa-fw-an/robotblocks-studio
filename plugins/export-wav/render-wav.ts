import type { Booking, ExportCtx } from '@rbs/plugin-api';
import type { SoundRenderService } from '../sound/services';
import { cutIntoPieces, PIECE_SECONDS, SAMPLE_RATE } from './sound-pieces';
import { wavHeader, wavSamples } from './wav-file';

// The sound plugin always renders left and right.
const CHANNEL_COUNT = 2;

// Lays a piece's samples over the ones already there. Both start at the same moment.
function mixInto(under: Float32Array, over: Float32Array): Float32Array {
  const mixed = new Float32Array(Math.max(under.length, over.length));
  mixed.set(under);
  for (let frame = 0; frame < over.length; frame++) {
    mixed[frame] = (mixed[frame] ?? 0) + (over[frame] ?? 0);
  }
  return mixed;
}

function emptyChannels(): Float32Array[] {
  return Array.from({ length: CHANNEL_COUNT }, () => new Float32Array(0));
}

/** The song's sound as a WAV file, made a piece at a time so only one piece is ever held as raw
 * sound. Gives back `undefined` when the user cancels. */
export async function renderWav(
  ctx: ExportCtx,
  bookings: readonly Booking[],
  seconds: number,
): Promise<Blob | undefined> {
  const renderer = ctx.api.services.get<SoundRenderService>('sound.render');
  const frames = Math.round(seconds * SAMPLE_RATE);
  const pieces = cutIntoPieces(bookings, seconds);
  const parts: BlobPart[] = [
    wavHeader({ sampleRate: SAMPLE_RATE, channelCount: CHANNEL_COUNT, frames }),
  ];
  // What has been made and not written yet: the last piece's sound past its own part.
  let waiting = emptyChannels();
  for (let start = 0; start < seconds; start += PIECE_SECONDS) {
    // One piece takes a moment, so a short song shows no bar.
    if (seconds > PIECE_SECONDS) ctx.showProgress(start / seconds);
    const piece = pieces.find((made) => made.start === start);
    if (piece !== undefined) {
      const sound = await renderer.renderOffline(piece.bookings, piece.seconds, SAMPLE_RATE);
      waiting = waiting.map((under, side) => mixInto(under, sound.channels[side] ?? under));
    }
    if (ctx.signal.aborted) return undefined;
    const ownFrames = Math.min(PIECE_SECONDS * SAMPLE_RATE, frames - start * SAMPLE_RATE);
    parts.push(wavSamples(waiting, ownFrames));
    waiting = waiting.map((channel) => channel.slice(ownFrames));
  }
  return new Blob(parts);
}
