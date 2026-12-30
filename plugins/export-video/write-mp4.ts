import type { ExportCtx } from '@rbs/plugin-api';
import type { AudioSample, AudioSampleInit, AudioSampleSource } from 'mediabunny';
import type { RenderedSound } from '../sound/services';
import type { StageFilm } from '../stage/services';
import { FRAMES_PER_SECOND, frameTimes } from './frame-times';

/** What goes into the MP4 file: the canvas the film paints on, how long it runs, and its sound, if it has one. */
export type VideoParts = {
  canvas: OffscreenCanvas;
  film: StageFilm;
  seconds: number;
  sound: RenderedSound | undefined;
};

// A second of stereo sound is about 350 KB, so only that much is copied at a time, never the whole sound.
const SOUND_PIECE_SECONDS = 1;

function soundLength(sound: RenderedSound): number {
  return sound.channels[0]?.length ?? 0;
}

// "Planar" sound is all of the left channel, then all of the right, in one list.
// Each piece gets a new list of its own, because mediabunny reads a piece's list from its very start.
function soundPiece(sound: RenderedSound, startSeconds: number): AudioSampleInit {
  const first = Math.round(startSeconds * sound.sampleRate);
  const end = Math.min(
    first + Math.round(SOUND_PIECE_SECONDS * sound.sampleRate),
    soundLength(sound),
  );
  const pieceLength = end - first;
  const data = new Float32Array(pieceLength * sound.channels.length);
  sound.channels.forEach((channel, index) => {
    data.set(channel.subarray(first, end), index * pieceLength);
  });
  return {
    data,
    format: 'f32-planar',
    numberOfChannels: sound.channels.length,
    sampleRate: sound.sampleRate,
    timestamp: first / sound.sampleRate,
  };
}

// A piece holds its sound in memory until it is closed.
async function addPiece(audio: AudioSampleSource, piece: AudioSample): Promise<void> {
  await audio.add(piece);
  piece.close();
}

/** Writes the film, one frame at a time, and its sound as an MP4 file: H.264 pictures and AAC sound. Gives back `undefined` when the user cancels. */
export async function writeMp4(
  ctx: Pick<ExportCtx, 'showProgress' | 'signal'>,
  { canvas, film, seconds, sound }: VideoParts,
): Promise<Uint8Array | undefined> {
  const mediabunny = await import('mediabunny');
  const output = new mediabunny.Output({
    // The index goes at the end, so the encoded video isn't held twice while the file is finished.
    // That is fine for a downloaded file.
    format: new mediabunny.Mp4OutputFormat({ fastStart: false }),
    target: new mediabunny.BufferTarget(),
  });
  const quality = new mediabunny.Quality('high');
  const video = new mediabunny.CanvasSource(canvas, { codec: 'avc', quality });
  output.addVideoTrack(video, { frameRate: FRAMES_PER_SECOND });
  const audio = new mediabunny.AudioSampleSource({ codec: 'aac', quality });
  if (sound !== undefined) output.addAudioTrack(audio);
  await output.start();
  const soundSeconds = sound === undefined ? 0 : soundLength(sound) / sound.sampleRate;
  let soundAddedUntil = 0;
  // Adds the next pieces of sound, in time order, until one starts after `limit` or the sound ends.
  const addSoundUntil = async (limit: number) => {
    if (sound === undefined) return;
    while (soundAddedUntil <= limit && soundAddedUntil < soundSeconds) {
      await addPiece(audio, new mediabunny.AudioSample(soundPiece(sound, soundAddedUntil)));
      soundAddedUntil += SOUND_PIECE_SECONDS;
    }
  };
  for (const time of frameTimes(seconds)) {
    if (ctx.signal.aborted) {
      await output.cancel();
      return undefined;
    }
    // Once a second is often enough for the bar to move.
    if (Number.isInteger(time)) ctx.showProgress(time / seconds);
    // The file is written in time order, so each second of sound goes in just before its pictures:
    // then neither track waits long in memory for the other.
    await addSoundUntil(time);
    film.paintAt(time);
    await video.add(time, 1 / FRAMES_PER_SECOND);
  }
  // The sound can run a little past the last frame's time.
  await addSoundUntil(soundSeconds);
  await output.finalize();
  const file = output.target.buffer;
  if (file === null) throw new Error('The MP4 file was not finished');
  return new Uint8Array(file);
}
