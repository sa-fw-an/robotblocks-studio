import type { EngineApi } from '@rbs/plugin-api';
import { letGo, makeMicRecording, startBrowserRecorder } from './mic-recording';
import type { ClipRecorder } from './mic-recording';
import type { MicReading, SoundMicService } from './services';

// 2048 samples is about 46 ms at 44.1 kHz: long enough for a low voice, short enough to follow it.
const SAMPLE_COUNT = 2048;
const LOUDEST = 100;
const DECIBELS_PER_TENFOLD_POWER = 10;
const SILENT: MicReading = { loudness: 0, hz: 0, sureness: 0 };

/** The open microphone as the service reads it: the sound wave now, and how loud each frequency is in decibels. */
type MicInput = {
  sampleRate: number;
  readWave(into: Float32Array<ArrayBuffer>): void;
  readSpectrum(into: Float32Array<ArrayBuffer>): void;
  close(): void;
};

/** The parts of the browser the microphone uses, so a test can hand in fakes. */
export type MicDevices = {
  // Rejects when the user says no, or there is no microphone.
  askForStream(): Promise<MediaStream>;
  listen(stream: MediaStream, sampleCount: number): MicInput;
  startRecorder(stream: MediaStream): ClipRecorder;
};

/** The real browser parts: a plain Web Audio analyser, outside Tone, as it only listens (07 §14). */
export const browserMicDevices: MicDevices = {
  askForStream: () => navigator.mediaDevices.getUserMedia({ audio: true }),
  startRecorder: startBrowserRecorder,
  listen(stream, sampleCount) {
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = sampleCount;
    source.connect(analyser);
    return {
      sampleRate: context.sampleRate,
      readWave: (into) => {
        analyser.getFloatTimeDomainData(into);
      },
      readSpectrum: (into) => {
        analyser.getFloatFrequencyData(into);
      },
      close: () => {
        source.disconnect();
        void context.close();
      },
    };
  },
};

// Loudness is the wave's root mean square, times 100, as v3's loudness block worked it out.
function readLoudness(input: MicInput): number {
  const wave = new Float32Array(SAMPLE_COUNT);
  input.readWave(wave);
  const sum = wave.reduce((total, sample) => total + sample * sample, 0);
  return Math.min(LOUDEST, Math.round(Math.sqrt(sum / SAMPLE_COUNT) * LOUDEST));
}

// The pitch is the loudest frequency, as in v3's pitch block; sureness is its share of all the sound.
function readPitch(input: MicInput): { hz: number; sureness: number } {
  const spectrum = new Float32Array(SAMPLE_COUNT / 2);
  input.readSpectrum(spectrum);
  const powers = [...spectrum].map((decibels) => 10 ** (decibels / DECIBELS_PER_TENFOLD_POWER));
  let loudest = 1;
  for (let bin = 2; bin < powers.length; bin++) {
    if ((powers[bin] ?? 0) > (powers[loudest] ?? 0)) loudest = bin;
  }
  const total = powers.slice(1).reduce((sum, power) => sum + power, 0);
  const sureness = total > 0 ? (powers[loudest] ?? 0) / total : 0;
  return { hz: (loudest * input.sampleRate) / SAMPLE_COUNT, sureness };
}

// What the service holds between calls. `isWanted` is false once `close` is called, so a stream
// that arrives after Stop is let go at once.
type MicState = {
  stream: MediaStream | undefined;
  input: MicInput | undefined;
  opening: Promise<boolean> | undefined;
  isWanted: boolean;
};

async function ask(devices: MicDevices, state: MicState): Promise<boolean> {
  let stream: MediaStream;
  try {
    stream = await devices.askForStream();
  } catch {
    // A refusal is an answer, not a fault: the blocks read 0 and the run goes on (04 §11.6).
    return false;
  }
  if (!state.isWanted) {
    letGo(stream);
    return false;
  }
  state.stream = stream;
  state.input = devices.listen(stream, SAMPLE_COUNT);
  return true;
}

/** The `sound.mic` service: one microphone, opened on request and read at any moment (07 §14). */
export function makeMicService(
  devices: MicDevices,
  engine: Pick<EngineApi, 'isRendering'>,
): SoundMicService {
  const state: MicState = {
    stream: undefined,
    input: undefined,
    opening: undefined,
    isWanted: false,
  };
  return {
    ...makeMicRecording(devices),
    open() {
      state.isWanted = true;
      if (state.input !== undefined) return Promise.resolve(true);
      state.opening ??= ask(devices, state).finally(() => {
        state.opening = undefined;
      });
      return state.opening;
    },
    read() {
      // An export must not depend on what the room sounds like now (07 §13.2).
      if (state.input === undefined || engine.isRendering()) return SILENT;
      return { loudness: readLoudness(state.input), ...readPitch(state.input) };
    },
    close() {
      state.isWanted = false;
      state.input?.close();
      letGo(state.stream);
      state.input = undefined;
      state.stream = undefined;
    },
  };
}
