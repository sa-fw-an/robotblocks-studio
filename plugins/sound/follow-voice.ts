import { letGo } from './mic-recording';
import type { SoundSingingService, VoiceListener, VoiceProblem } from './services';
import { makeMomentReader } from './voice-moments';

// The analyser's longest memory: over half a second, so a page busy for a moment loses nothing.
const SAMPLE_COUNT = 32_768;
const READ_EVERY_MS = 50;
// Nobody hums or whistles outside these, but a room rumbles and hisses there.
const LOWEST_HZ = 65;
const HIGHEST_HZ = 5000;

/** The parts of the browser that following a voice uses, so a test can hand in fakes. */
export type VoiceDevices = {
  // Rejects when the user says no, or there is no microphone.
  askForStream(): Promise<MediaStream>;
  listen(stream: MediaStream): VoiceInput;
};

/** The open microphone as it is followed: its newest samples, and the time the last one was heard. */
type VoiceInput = {
  sampleRate: number;
  sampleCount: number;
  readNow(into: Float32Array<ArrayBuffer>): number;
  close(): void;
};

/** The real browser parts: a plain Web Audio analyser behind two filters. */
export const browserVoiceDevices: VoiceDevices = {
  askForStream: () =>
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    }),
  listen(stream) {
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const lowCut = new BiquadFilterNode(context, { type: 'highpass', frequency: LOWEST_HZ });
    const highCut = new BiquadFilterNode(context, { type: 'lowpass', frequency: HIGHEST_HZ });
    const analyser = new AnalyserNode(context, { fftSize: SAMPLE_COUNT });
    source.connect(lowCut).connect(highCut).connect(analyser);
    return {
      sampleRate: context.sampleRate,
      sampleCount: SAMPLE_COUNT,
      readNow: (into) => {
        analyser.getFloatTimeDomainData(into);
        return context.currentTime;
      },
      close: () => {
        source.disconnect();
        void context.close();
      },
    };
  },
};

function problemOf(error: unknown): VoiceProblem {
  // On a page without https the browser has no `mediaDevices` at all.
  if (!('mediaDevices' in navigator)) return 'refused';
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'refused';
  return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'busy';
}

// Some browsers refuse a microphone whose sample rate is not the speakers', so its stream is let go.
function openInput(devices: VoiceDevices, stream: MediaStream): VoiceInput | undefined {
  try {
    return devices.listen(stream);
  } catch {
    letGo(stream);
    return undefined;
  }
}

function follow(input: VoiceInput, listener: VoiceListener): () => void {
  const latest = new Float32Array(input.sampleCount);
  const readMoments = makeMomentReader(input.sampleRate);
  const timer = setInterval(() => {
    const now = input.readNow(latest);
    const moments = readMoments(latest, now);
    if (moments.length > 0) listener.hear(moments);
  }, READ_EVERY_MS);
  return () => {
    clearInterval(timer);
    input.close();
  };
}

// Stopping a track ourselves sends no `ended`, so this is the microphone going away.
function tellWhenEnded(stream: MediaStream, listener: VoiceListener): void {
  for (const track of stream.getTracks()) {
    track.addEventListener('ended', () => {
      listener.ended();
    });
  }
}

/** The `sound.singing` service, and a way to let go of every microphone when the plugin is turned off. */
export function makeSingingService(
  devices: VoiceDevices,
): SoundSingingService & { dispose(): void } {
  const stops = new Set<() => void>();
  let isDisposed = false;
  return {
    async follow(listener) {
      let stream: MediaStream;
      try {
        stream = await devices.askForStream();
      } catch (error) {
        // A refusal is an answer, not a fault: the tool says what to do.
        return { problem: problemOf(error) };
      }
      if (isDisposed) {
        letGo(stream);
        return { problem: 'busy' };
      }
      const input = openInput(devices, stream);
      if (input === undefined) return { problem: 'busy' };
      const stopFollowing = follow(input, listener);
      const stop = () => {
        // A second stop, like Stop and then closing the tool, does nothing.
        if (!stops.delete(stop)) return;
        stopFollowing();
        letGo(stream);
      };
      stops.add(stop);
      tellWhenEnded(stream, listener);
      return { stop };
    },
    dispose: () => {
      isDisposed = true;
      for (const stop of [...stops]) stop();
    },
  };
}
