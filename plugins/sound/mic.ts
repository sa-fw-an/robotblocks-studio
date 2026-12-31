import type { EngineApi } from '@rbs/plugin-api';
import { findPitch, pitchWindow } from './find-pitch';
import { makeMicRecording, startBrowserRecorder } from './mic-recording';
import type { ClipRecorder } from './mic-recording';
import { askForMicrophone, letGo } from './microphone';
import type { MicReading, SoundMicService } from './services';

const LOUDEST = 100;
const SILENT: MicReading = { loudness: 0, hz: 0 };

/** The open microphone as the service reads it: its latest stretch of the sound wave. */
type MicInput = {
  sampleRate: number;
  // As many as finding a pitch needs: long enough for a low voice, short enough to follow it.
  sampleCount: number;
  readWave(into: Float32Array<ArrayBuffer>): void;
  close(): void;
};

/** The parts of the browser the microphone uses, so a test can hand in fakes. */
export type MicDevices = {
  // Rejects when the user says no, or there is no microphone.
  askForStream(): Promise<MediaStream>;
  listen(stream: MediaStream): MicInput;
  startRecorder(stream: MediaStream): ClipRecorder;
};

/** The real browser parts: a plain Web Audio analyser, outside Tone, as it only listens. */
export const browserMicDevices: MicDevices = {
  askForStream: () => askForMicrophone(true),
  startRecorder: startBrowserRecorder,
  listen(stream) {
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = pitchWindow(context.sampleRate);
    source.connect(analyser);
    return {
      sampleRate: context.sampleRate,
      sampleCount: analyser.fftSize,
      readWave: (into) => {
        analyser.getFloatTimeDomainData(into);
      },
      close: () => {
        source.disconnect();
        void context.close();
      },
    };
  },
};

// Loudness is the wave's root mean square, times 100.
function readLoudness(wave: Float32Array): number {
  const sum = wave.reduce((total, sample) => total + sample * sample, 0);
  return Math.min(LOUDEST, Math.round(Math.sqrt(sum / wave.length) * LOUDEST));
}

function readMic(input: MicInput): MicReading {
  const wave = new Float32Array(input.sampleCount);
  input.readWave(wave);
  return {
    loudness: readLoudness(wave),
    // Finding a pitch takes about a million steps, so it is worked out only when asked for.
    get hz() {
      return findPitch(wave, input.sampleRate) ?? SILENT.hz;
    },
  };
}

// What the service holds between calls. `openers` counts the parts that opened the microphone and
// have not closed it, so a stream that arrives after the last one closed is let go at once.
type MicState = {
  stream: MediaStream | undefined;
  input: MicInput | undefined;
  opening: Promise<boolean> | undefined;
  openers: number;
};

async function ask(devices: MicDevices, state: MicState): Promise<boolean> {
  let stream: MediaStream;
  try {
    stream = await devices.askForStream();
  } catch {
    // A refusal is an answer, not a fault: the blocks read 0 and the run goes on.
    return false;
  }
  if (state.openers === 0) {
    letGo(stream);
    return false;
  }
  try {
    state.input = devices.listen(stream);
  } catch {
    // Some browsers refuse a microphone whose sample rate is not the speakers': the same answer as none.
    letGo(stream);
    return false;
  }
  state.stream = stream;
  return true;
}

function closeForAll(state: MicState): void {
  state.openers = 0;
  state.input?.close();
  letGo(state.stream);
  state.input = undefined;
  state.stream = undefined;
}

/** The `sound.mic` service, and a way to let go of the microphone when the plugin is turned off. */
type MicService = SoundMicService & { dispose(): void };

/** The `sound.mic` service: one microphone, opened on request and read at any moment. */
export function makeMicService(
  devices: MicDevices,
  engine: Pick<EngineApi, 'isRendering'>,
): MicService {
  const state: MicState = {
    stream: undefined,
    input: undefined,
    opening: undefined,
    openers: 0,
  };
  return {
    ...makeMicRecording(devices),
    open() {
      state.openers += 1;
      if (state.input !== undefined) return Promise.resolve(true);
      state.opening ??= ask(devices, state).finally(() => {
        state.opening = undefined;
      });
      return state.opening;
    },
    read() {
      // An export must not depend on what the room sounds like now.
      if (state.input === undefined || engine.isRendering()) return SILENT;
      return readMic(state.input);
    },
    close() {
      if (state.openers <= 1) closeForAll(state);
      else state.openers -= 1;
    },
    dispose: () => {
      closeForAll(state);
    },
  };
}
