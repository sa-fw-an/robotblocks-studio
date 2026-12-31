import { beforeEach, expect, test, vi } from 'vitest';
import { browserVoiceDevices } from '../follow-voice';
import { browserMicDevices } from '../mic';
import { letGo } from '../microphone';
import { makeToneOutput } from '../tone-output';

// A stand-in for Tone's one shared audio context: it keeps its listeners by event, and its timers.
const toneContext = vi.hoisted(() => {
  let listeners: { event: string; listener: () => void }[] = [];
  return {
    send: (event: string) => {
      for (const each of listeners) if (each.event === event) each.listener();
    },
    timerSeconds: [] as number[],
    timers: [] as (() => void)[],
    isOffline: false,
    state: 'suspended',
    rawContext: { currentTime: 0 },
    on: (event: string, listener: () => void) => listeners.push({ event, listener }),
    off: (event: string, listener: () => void) => {
      listeners = listeners.filter((each) => each.event !== event || each.listener !== listener);
    },
    setTimeout: (callback: () => void, seconds: number) => {
      toneContext.timers.push(callback);
      toneContext.timerSeconds.push(seconds);
    },
  };
});

// A synth voice that is silent at clock time 1. It notes the part it plays into.
const playedInto = vi.hoisted(() => [] as unknown[]);
vi.mock('../tone-synths', () => ({
  startSynthVoice: (_synth: string, _request: unknown, output: unknown) => {
    playedInto.push(output);
    return { parts: [], fader: {}, silentAt: 1 };
  },
}));

const SYNTH_VOICE = {
  channel: 'preview',
  sound: { kind: 'synth', synth: 'sine' },
  hz: 440,
  at: 0,
  length: 0.5,
  loudness: 1,
} as const;

// How Tone's parts were wired, and which files were fetched.
const heard = vi.hoisted(() => ({ wiring: [] as string[], fetched: [] as string[] }));

// A recording of 1000 samples a second whose first 3 samples are silent.
const recording = vi.hoisted(() => {
  const made = {
    numberOfChannels: 1,
    sampleRate: 1000,
    duration: 0.005,
    getChannelData: () => Float32Array.from([0, 0.0001, 0, 0.5, 0.2]),
    slice: (start: number) => {
      heard.wiring.push(`recording cut from ${String(start)} s`);
      return made;
    },
  };
  return made;
});

vi.mock('tone', () => {
  function standIn(name: string) {
    return class {
      name = name;
      constructor(...args: unknown[]) {
        heard.wiring.push(`new ${name} ${JSON.stringify(args)}`);
      }
      connect(next: { name: string }) {
        heard.wiring.push(`${name} -> ${next.name}`);
        return this;
      }
      toDestination() {
        heard.wiring.push(`${name} -> speakers`);
        return this;
      }
      dispose() {
        return this;
      }
    };
  }
  const fromUrl = (url: string) => {
    heard.fetched.push(url);
    return url === 'missing.mp3' ? Promise.reject(new Error('404')) : Promise.resolve(recording);
  };
  return {
    getContext: () => toneContext,
    start: () => Promise.resolve(),
    Gain: standIn('Gain'),
    Limiter: standIn('Limiter'),
    ToneAudioBuffer: { fromUrl },
  };
});

beforeEach(() => {
  playedInto.length = 0;
  heard.wiring.length = 0;
  heard.fetched.length = 0;
  toneContext.timerSeconds.length = 0;
  toneContext.timers.length = 0;
  toneContext.isOffline = false;
  toneContext.rawContext = { currentTime: 0 };
});

test('a change of the audio context, like the browser letting sound start, is told until the output is let go', () => {
  const output = makeToneOutput();
  const heard = vi.fn();
  output.onUnlockChange(heard);

  toneContext.send('statechange');
  expect(heard).toHaveBeenCalledOnce();

  output.dispose();
  toneContext.send('statechange');
  expect(heard).toHaveBeenCalledOnce();
});

test('every sound reaches the speakers through the master volume, then a gentle limiter', () => {
  makeToneOutput();

  expect(heard.wiring).toEqual([
    'new Limiter [-3]',
    'Limiter -> speakers',
    'new Gain [1]',
    'Gain -> Limiter',
  ]);
});

test("the output delay counts the limiter's look-ahead, also where the browser reports no latency", () => {
  const output = makeToneOutput();

  expect(output.outputDelay()).toBe(0.006);
});

test("the output delay counts the speakers' latency, which only the browser's own context inside Tone's reports", () => {
  Object.assign(toneContext.rawContext, { _nativeAudioContext: { outputLatency: 0.2 } });

  expect(makeToneOutput().outputDelay()).toBeCloseTo(0.206);
});

test('a recording is fetched once, then kept, and tells its length in seconds each time', async () => {
  const output = makeToneOutput();

  expect(await output.loadSample('piano.mp3')).toBe(0.005);
  expect(await output.loadSample('piano.mp3')).toBe(0.005);
  expect(heard.fetched).toEqual(['piano.mp3']);
});

test('a recording that cannot be fetched fails to load', async () => {
  const output = makeToneOutput();

  await expect(output.loadSample('missing.mp3')).rejects.toThrow('404');
});

test('the silence at the start of a loaded recording is cut, so its notes start on time', async () => {
  const output = makeToneOutput();

  await output.loadSample('piano.mp3');

  expect(heard.wiring).toContain('recording cut from 0.003 s');
});

test('a voice is let go a little after it is silent, so its parts do not pile up', () => {
  makeToneOutput().startVoice(SYNTH_VOICE);

  expect(toneContext.timerSeconds).toEqual([1.1]);
});

test('an offline render lets go of no voice, because its timers all run before it renders', () => {
  toneContext.isOffline = true;

  makeToneOutput().startVoice(SYNTH_VOICE);

  expect(toneContext.timerSeconds).toEqual([]);
});

test("each thread's voices play into that thread's own gain, which leads to the master volume", () => {
  const output = makeToneOutput();

  output.startVoice({ ...SYNTH_VOICE, channel: '2/sound.sine' });
  output.startVoice({ ...SYNTH_VOICE, channel: '2/sound.piano' });
  output.startVoice({ ...SYNTH_VOICE, channel: '5/sound.sine' });

  expect([...output.threadOutputs.keys()]).toEqual([2, 5]);
  expect(playedInto).toEqual([
    output.threadOutputs.get(2),
    output.threadOutputs.get(2),
    output.threadOutputs.get(5),
  ]);
  expect(heard.wiring.filter((wire) => wire === 'Gain -> Gain')).toHaveLength(2);
});

test("an ended thread's gain is let go when the next thread first sounds, a running or sounding one's is kept", () => {
  const running = new Set([1, 2, 3]);
  const output = makeToneOutput((thread) => running.has(thread));
  output.startVoice({ ...SYNTH_VOICE, channel: '1/sound.sine' });
  output.startVoice({ ...SYNTH_VOICE, channel: '2/sound.sine' });
  for (const letGo of toneContext.timers) letGo();
  output.startVoice({ ...SYNTH_VOICE, channel: '3/sound.sine' });
  running.delete(2);
  running.delete(3);

  output.startVoice({ ...SYNTH_VOICE, channel: '4/sound.sine' });

  expect([...output.threadOutputs.keys()]).toEqual([1, 3, 4]);
});

test('a preview, which belongs to no thread, plays straight into the master volume', () => {
  const output = makeToneOutput();

  output.startVoice(SYNTH_VOICE);

  expect(output.threadOutputs.size).toBe(0);
});

test('in Safari, turning sound on leaves room for the microphone, and never takes an open one away', async () => {
  const audioSession = { type: 'auto' };
  const getUserMedia = () =>
    audioSession.type === 'playback'
      ? Promise.reject(new DOMException('No', 'InvalidStateError'))
      : Promise.resolve({ getTracks: () => [] });
  vi.stubGlobal('navigator', { audioSession, mediaDevices: { getUserMedia } });
  const output = makeToneOutput();

  await output.ready();
  expect(audioSession.type).toBe('playback');
  const streams = [await browserMicDevices.askForStream()];
  await output.ready();
  streams.push(await browserVoiceDevices.askForStream());
  expect(audioSession.type).toBe('play-and-record');

  for (const stream of streams) letGo(stream);
  expect(audioSession.type).toBe('playback');
  vi.unstubAllGlobals();
});
