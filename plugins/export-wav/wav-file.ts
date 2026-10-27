import type { RenderedSound } from '../sound/services';

const HEADER_BYTES = 44;
// The header's size fields count the bytes after them: 8 fewer than the file for RIFF.
const RIFF_SIZE_FIELD_BYTES = 8;
const FORMAT_CHUNK_BYTES = 16;
const PCM = 1;
const BITS_PER_SAMPLE = 16;
const BYTES_PER_SAMPLE = BITS_PER_SAMPLE / 8;
// 16-bit samples go from -32768 to 32767.
const LOWEST_SAMPLE = 32768;
const HIGHEST_SAMPLE = 32767;

function writeText(view: DataView, at: number, text: string): void {
  new TextEncoder().encode(text).forEach((byte, index) => {
    view.setUint8(at + index, byte);
  });
}

// The 44-byte header of a plain PCM WAV file. Its numbers are written smallest byte first.
function writeHeader(view: DataView, sound: RenderedSound, dataBytes: number): void {
  const channelCount = sound.channels.length;
  const bytesPerFrame = channelCount * BYTES_PER_SAMPLE;
  writeText(view, 0, 'RIFF');
  view.setUint32(4, HEADER_BYTES - RIFF_SIZE_FIELD_BYTES + dataBytes, true);
  writeText(view, 8, 'WAVE');
  writeText(view, 12, 'fmt ');
  view.setUint32(16, FORMAT_CHUNK_BYTES, true);
  view.setUint16(20, PCM, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sound.sampleRate, true);
  view.setUint32(28, sound.sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeText(view, 36, 'data');
  view.setUint32(40, dataBytes, true);
}

// A sample from -1 to 1 becomes a whole number from -32768 to 32767. Louder is kept at the edge.
function toWholeSample(sample: number): number {
  const kept = Math.min(Math.max(sample, -1), 1);
  return Math.round(kept < 0 ? kept * LOWEST_SAMPLE : kept * HIGHEST_SAMPLE);
}

// The channels' samples take turns: left, right, left, right…
function writeSamples(view: DataView, channels: readonly Float32Array[], frames: number): void {
  let at = HEADER_BYTES;
  for (let frame = 0; frame < frames; frame++) {
    for (const channel of channels) {
      view.setInt16(at, toWholeSample(channel[frame] ?? 0), true);
      at += BYTES_PER_SAMPLE;
    }
  }
}

/** A 16-bit PCM WAV file of this sound, with every channel it has. */
export function writeWav(sound: RenderedSound): Uint8Array {
  const frames = sound.channels[0]?.length ?? 0;
  const dataBytes = frames * sound.channels.length * BYTES_PER_SAMPLE;
  const bytes = new Uint8Array(HEADER_BYTES + dataBytes);
  const view = new DataView(bytes.buffer);
  writeHeader(view, sound, dataBytes);
  writeSamples(view, sound.channels, frames);
  return bytes;
}
