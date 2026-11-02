import type { AudioSampleInit } from 'mediabunny';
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

// "Planar" sound is all of the left channel, then all of the right, in one list.
function soundSample(sound: RenderedSound): AudioSampleInit {
  const length = sound.channels[0]?.length ?? 0;
  const data = new Float32Array(length * sound.channels.length);
  sound.channels.forEach((channel, index) => {
    data.set(channel, index * length);
  });
  return {
    data,
    format: 'f32-planar',
    numberOfChannels: sound.channels.length,
    sampleRate: sound.sampleRate,
    timestamp: 0,
  };
}

/** Writes the film, one frame at a time, and its sound as an MP4 file: H.264 pictures and AAC sound. */
export async function writeMp4({ canvas, film, seconds, sound }: VideoParts): Promise<Uint8Array> {
  const mediabunny = await import('mediabunny');
  const output = new mediabunny.Output({
    format: new mediabunny.Mp4OutputFormat(),
    target: new mediabunny.BufferTarget(),
  });
  const quality = new mediabunny.Quality('high');
  const video = new mediabunny.CanvasSource(canvas, { codec: 'avc', quality });
  output.addVideoTrack(video, { frameRate: FRAMES_PER_SECOND });
  const audio = new mediabunny.AudioSampleSource({ codec: 'aac', quality });
  if (sound !== undefined) output.addAudioTrack(audio);
  await output.start();
  // The sound goes in first: it is the smaller part, so less waits in memory for the other track.
  if (sound !== undefined) await audio.add(new mediabunny.AudioSample(soundSample(sound)));
  for (const time of frameTimes(seconds)) {
    film.paintAt(time);
    await video.add(time, 1 / FRAMES_PER_SECOND);
  }
  await output.finalize();
  const file = output.target.buffer;
  if (file === null) throw new Error('The MP4 file was not finished');
  return new Uint8Array(file);
}
