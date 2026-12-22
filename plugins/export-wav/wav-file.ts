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

/** What a WAV file's header says about its sound. A frame is one sample of every channel. */
type WavFormat = { sampleRate: number; channelCount: number; frames: number };

function writeText(view: DataView, at: number, text: string): void {
  new TextEncoder().encode(text).forEach((byte, index) => {
    view.setUint8(at + index, byte);
  });
}

/** The 44-byte header of a 16-bit PCM WAV file. Its numbers are written smallest byte first. */
export function wavHeader({
  sampleRate,
  channelCount,
  frames,
}: WavFormat): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  const bytesPerFrame = channelCount * BYTES_PER_SAMPLE;
  const dataBytes = frames * bytesPerFrame;
  writeText(view, 0, 'RIFF');
  view.setUint32(4, HEADER_BYTES - RIFF_SIZE_FIELD_BYTES + dataBytes, true);
  writeText(view, 8, 'WAVE');
  writeText(view, 12, 'fmt ');
  view.setUint32(16, FORMAT_CHUNK_BYTES, true);
  view.setUint16(20, PCM, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeText(view, 36, 'data');
  view.setUint32(40, dataBytes, true);
  return bytes;
}

// A sample from -1 to 1 becomes a whole number from -32768 to 32767. Louder is kept at the edge.
function toWholeSample(sample: number): number {
  const kept = Math.min(Math.max(sample, -1), 1);
  return Math.round(kept < 0 ? kept * LOWEST_SAMPLE : kept * HIGHEST_SAMPLE);
}

/** The samples after the header, taking turns: left, right, left, right… A channel that is too
 * short is filled up with silence. */
export function wavSamples(
  channels: readonly Float32Array[],
  frames: number,
): Int16Array<ArrayBuffer> {
  // Written whole, as it is far quicker. Every device that runs a browser keeps the smallest byte first, as WAV does.
  const samples = new Int16Array(frames * channels.length);
  for (const [side, channel] of channels.entries()) {
    const filled = Math.min(frames, channel.length);
    for (let frame = 0; frame < filled; frame++) {
      samples[frame * channels.length + side] = toWholeSample(channel[frame] ?? 0);
    }
  }
  return samples;
}
