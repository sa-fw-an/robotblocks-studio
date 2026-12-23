import workletAddress from './listen-worklet.ts?worker&url';
import { wavHeader, wavSamples } from './wav-file';

const CHANNEL_COUNT = 2;

/** Hears a stream and keeps every sample of it. */
export type SoundListener = {
  start(stream: MediaStream): void;
  /** Lets go of the stream and gives back what was heard as a WAV file. */
  finish(): Blob;
};

/** Whether this browser can hand over the samples it plays. */
export function canListen(): boolean {
  return typeof AudioWorkletNode !== 'undefined';
}

/** Gets a listener ready. The browser's own recorder would be shorter code, but it leaves long silences out. */
export async function openListener(): Promise<SoundListener> {
  const context = new AudioContext();
  try {
    await context.audioWorklet.addModule(workletAddress);
  } catch (error) {
    void context.close();
    throw error;
  }
  const node = new AudioWorkletNode(context, 'listener', {
    channelCount: CHANNEL_COUNT,
    channelCountMode: 'explicit',
  });
  const heard: Int16Array<ArrayBuffer>[] = [];
  const keep = ({ data }: MessageEvent<Float32Array[]>) => {
    heard.push(wavSamples(data, data[0]?.length ?? 0));
  };
  node.port.start();
  // It plays only silence, but some browsers run only what leads to the speakers.
  node.connect(context.destination);
  return {
    start: (stream) => {
      // Only from here: the audio thread sends silence too while Play gets ready.
      node.port.addEventListener('message', keep);
      context.createMediaStreamSource(stream).connect(node);
    },
    finish: () => {
      void context.close();
      const samples = heard.reduce((sum, part) => sum + part.length, 0);
      const { sampleRate } = context;
      const frames = samples / CHANNEL_COUNT;
      return new Blob([wavHeader({ sampleRate, channelCount: CHANNEL_COUNT, frames }), ...heard]);
    },
  };
}
