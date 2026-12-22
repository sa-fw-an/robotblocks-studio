import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { RenderedSound } from '../../sound/services';
import { wavHeader, wavSamples } from '../wav-file';

const SAMPLE_RATE = 8000;

// A tenth of a second of a 440 Hz wave on the left and silence on the right: a fixed sound for the golden file.
function makeFixedSound(): RenderedSound {
  const length = SAMPLE_RATE / 10;
  const left = Float32Array.from({ length }, (_unused, index) =>
    Math.sin((2 * Math.PI * 440 * index) / SAMPLE_RATE),
  );
  return { sampleRate: SAMPLE_RATE, channels: [left, new Float32Array(length)] };
}

// The whole file of a sound: its header, then its samples.
function writeWav({ sampleRate, channels }: RenderedSound): Uint8Array {
  const frames = channels[0]?.length ?? 0;
  const header = wavHeader({ sampleRate, channelCount: channels.length, frames });
  return new Uint8Array([...header, ...new Uint8Array(wavSamples(channels, frames).buffer)]);
}

function headerOf(file: Uint8Array) {
  const view = new DataView(file.buffer);
  const text = (at: number) => new TextDecoder().decode(file.slice(at, at + 4));
  return {
    riff: text(0),
    riffSize: view.getUint32(4, true),
    wave: text(8),
    format: text(12),
    formatSize: view.getUint32(16, true),
    pcm: view.getUint16(20, true),
    channels: view.getUint16(22, true),
    sampleRate: view.getUint32(24, true),
    bytesPerSecond: view.getUint32(28, true),
    bytesPerFrame: view.getUint16(32, true),
    bitsPerSample: view.getUint16(34, true),
    data: text(36),
    dataSize: view.getUint32(40, true),
  };
}

test('"Each exporter matches its golden file for a fixed set of projects": a fixed sound writes the golden WAV byte for byte', () => {
  const golden = new Uint8Array(readFileSync(new URL('golden/tone.wav', import.meta.url)));

  expect(writeWav(makeFixedSound())).toEqual(golden);
});

test('the header says 16-bit PCM, stereo, the sample rate, and the exact length', () => {
  const file = writeWav(makeFixedSound());

  expect(headerOf(file)).toEqual({
    riff: 'RIFF',
    riffSize: 36 + 3200,
    wave: 'WAVE',
    format: 'fmt ',
    formatSize: 16,
    pcm: 1,
    channels: 2,
    sampleRate: 8000,
    bytesPerSecond: 32000,
    bytesPerFrame: 4,
    bitsPerSample: 16,
    data: 'data',
    dataSize: 3200,
  });
  expect(file.length).toBe(44 + 3200);
});

test('samples take turns left and right, from -32768 to 32767, and louder than the edge is kept at it', () => {
  const sound = {
    sampleRate: SAMPLE_RATE,
    channels: [Float32Array.from([1, -1]), Float32Array.from([2, -0.5])],
  };

  const view = new DataView(writeWav(sound).buffer, 44);

  expect([0, 2, 4, 6].map((at) => view.getInt16(at, true))).toEqual([32767, 32767, -32768, -16384]);
});
