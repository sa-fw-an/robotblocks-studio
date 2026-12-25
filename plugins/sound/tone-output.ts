import { Gain, getContext, Limiter, start, ToneAudioBuffer } from 'tone';
import type { ThreadId } from '@rbs/plugin-api';
import type { SoundOutput, VoiceRequest } from './sound-output';
import { startDesignedVoice } from './tone-designed-synth';
import { startSampleVoice, trimSilentStart } from './tone-samples';
import { startSynthVoice } from './tone-synths';
import { disposeToneVoice } from './tone-voice';
import type { ToneVoice } from './tone-voice';

// Without a click the browser never answers the unlock, so the run goes on silently.
const UNLOCK_WAIT_SECONDS = 1;
// Fades instead of cuts, because cutting a sound makes a click.
const STEAL_FADE_SECONDS = 0.01;
// About the time between two moves of a dragged slider, so a bend joins them without steps.
const BEND_SECONDS = 0.03;
// A voice is let go a little after its fade-out ends, so it is silent by then.
const LET_GO_MARGIN_SECONDS = 0.1;
const MILLISECONDS_PER_SECOND = 1000;
// A gentle limiter at the end, so many loud voices together never clip and crackle.
const LIMIT_DECIBELS = -3;
// The limiter's compressor holds sound back by 6 ms to look ahead, in Chromium, WebKit and Firefox
// alike (measured). outputLatency covers only the audio device, so it leaves this out.
const LIMITER_DELAY_SECONDS = 0.006;

function waitSeconds(seconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, seconds * MILLISECONDS_PER_SECOND);
  });
}

// Tone's own times add its look-ahead, so we read the raw audio time.
function rawNow(): number {
  return getContext().rawContext.currentTime;
}

// Tone wraps the browser's own context, and the wrapper leaves outputLatency out, so we ask the one inside.
function browserDelay(): number {
  const { rawContext } = getContext();
  const inner = '_nativeAudioContext' in rawContext ? rawContext._nativeAudioContext : undefined;
  // Safari doesn't report outputLatency yet, and then the browser's part is 0.
  if (typeof inner !== 'object' || inner === null || !('outputLatency' in inner)) return 0;
  return typeof inner.outputLatency === 'number' ? inner.outputLatency : 0;
}

function readOutputDelay(): number {
  return browserDelay() + LIMITER_DELAY_SECONDS;
}

// Safari's audio session is newer than TypeScript's list of browser parts.
type AudioSessionNavigator = Navigator & { audioSession: { type: string } };

function hasAudioSession(browser: Navigator): browser is AudioSessionNavigator {
  return 'audioSession' in browser;
}

async function unlockSound(): Promise<boolean> {
  // "Playback" sound plays even with the iPhone silent switch on, where Safari allows it.
  if (hasAudioSession(navigator)) navigator.audioSession.type = 'playback';
  await Promise.race([start(), waitSeconds(UNLOCK_WAIT_SECONDS)]);
  return getContext().state === 'running';
}

type PlayingVoice = ToneVoice & { thread: ThreadId | undefined };

// Every sound goes through one master volume, so Stop can fade them all at once.
// Each thread's voices meet in its own gain first, so the Oscilloscope can show each thread.
type ToneVoices = {
  master: Gain;
  limiter: Limiter;
  threadOutputs: Map<ThreadId, Gain>;
  isRunning: (thread: ThreadId) => boolean;
  playing: Map<number, PlayingVoice>;
  nextVoice: number;
  // Decoded recordings by address. They stay in memory once loaded.
  recordings: Map<string, ToneAudioBuffer>;
};

async function loadSample(voices: ToneVoices, url: string): Promise<number> {
  const kept = voices.recordings.get(url);
  if (kept !== undefined) return kept.duration;
  const recording = trimSilentStart(await ToneAudioBuffer.fromUrl(url));
  voices.recordings.set(url, recording);
  return recording.duration;
}

function letGoOfVoice(voices: ToneVoices, id: number): void {
  const voice = voices.playing.get(id);
  if (voice === undefined) return;
  voices.playing.delete(id);
  disposeToneVoice(voice);
}

// A channel like `3/sound.piano` belongs to thread 3. A preview's channel has no thread.
function threadOf(channel: string): ThreadId | undefined {
  const threadId = /^(\d+)\//.exec(channel)?.[1];
  return threadId === undefined ? undefined : Number(threadId);
}

// Each beat of an on-every-beat action is a new thread, so the gains of ended threads would pile up.
function letGoOfEndedThreads(voices: ToneVoices): void {
  const sounding = new Set([...voices.playing.values()].map((voice) => voice.thread));
  for (const [thread, threadOutput] of voices.threadOutputs) {
    if (sounding.has(thread) || voices.isRunning(thread)) continue;
    threadOutput.dispose();
    voices.threadOutputs.delete(thread);
  }
}

function outputFor(voices: ToneVoices, channel: string): Gain {
  const thread = threadOf(channel);
  if (thread === undefined) return voices.master;
  const known = voices.threadOutputs.get(thread);
  if (known !== undefined) return known;
  letGoOfEndedThreads(voices);
  const made = new Gain(1).connect(voices.master);
  voices.threadOutputs.set(thread, made);
  return made;
}

function startToneVoice(voices: ToneVoices, request: VoiceRequest): ToneVoice {
  const { sound } = request;
  const output = outputFor(voices, request.channel);
  if (sound.kind === 'synth') return startSynthVoice(sound.synth, request, output);
  if (sound.kind === 'designed-synth') return startDesignedVoice(sound.design, request, output);
  const recording = voices.recordings.get(sound.url);
  // The sound service only books a recording once loadSample has kept it.
  if (recording === undefined) throw new Error(`${sound.url} was booked before it loaded`);
  return startSampleVoice(request, recording, output);
}

function startVoice(voices: ToneVoices, request: VoiceRequest): number {
  const id = voices.nextVoice;
  voices.nextVoice += 1;
  const voice = startToneVoice(voices, request);
  voices.playing.set(id, { ...voice, thread: threadOf(request.channel) });
  // An offline render runs every timer before it renders, so letting go would silence the voice.
  if (getContext().isOffline) return id;
  getContext().setTimeout(
    () => {
      letGoOfVoice(voices, id);
    },
    voice.silentAt + LET_GO_MARGIN_SECONDS - rawNow(),
  );
  return id;
}

function silenceVoices({ master, playing }: ToneVoices, fadeSeconds: number): Promise<void> {
  const fading = [...playing.values()];
  playing.clear();
  master.gain.cancelScheduledValues(rawNow());
  master.gain.rampTo(0, fadeSeconds, rawNow());
  return waitSeconds(fadeSeconds).then(() => {
    for (const voice of fading) disposeToneVoice(voice);
    master.gain.cancelScheduledValues(rawNow());
    master.gain.setValueAtTime(1, rawNow());
  });
}

function disposeVoices({ master, limiter, threadOutputs, playing }: ToneVoices): void {
  for (const voice of playing.values()) disposeToneVoice(voice);
  playing.clear();
  for (const threadOutput of threadOutputs.values()) threadOutput.dispose();
  threadOutputs.clear();
  master.dispose();
  limiter.dispose();
}

/** The output on Tone, plus each thread's gain, by thread id, for the scope to listen to. */
export type ToneOutput = SoundOutput & { threadOutputs: ReadonlyMap<ThreadId, Gain> };

/** Makes the output. `isRunning` says whether a thread may still sound, so its gain is kept. */
export function makeToneOutput(isRunning: (thread: ThreadId) => boolean = () => true): ToneOutput {
  const limiter = new Limiter(LIMIT_DECIBELS).toDestination();
  const voices: ToneVoices = {
    master: new Gain(1).connect(limiter),
    limiter,
    threadOutputs: new Map(),
    isRunning,
    playing: new Map(),
    nextVoice: 0,
    recordings: new Map(),
  };
  const unlockListeners: (() => void)[] = [];
  return {
    threadOutputs: voices.threadOutputs,
    now: rawNow,
    ready: unlockSound,
    outputDelay: readOutputDelay,
    loadSample: (url) => loadSample(voices, url),
    startVoice: (request) => startVoice(voices, request),
    bendVoice: (id, hz, at) => {
      voices.playing.get(id)?.bend?.(hz, BEND_SECONDS, at);
    },
    stopVoice: (id, at) => {
      voices.playing.get(id)?.fader.gain.rampTo(0, STEAL_FADE_SECONDS, at);
    },
    setMasterVolume: (loudness, at) => {
      voices.master.gain.setValueAtTime(loudness, at);
    },
    silence: (fadeSeconds) => silenceVoices(voices, fadeSeconds),
    isUnlocked: () => getContext().state === 'running',
    onUnlockChange: (listener) => {
      getContext().on('statechange', listener);
      unlockListeners.push(listener);
    },
    // Tone's audio context outlives this output, so its listeners must go too, or they pile up.
    dispose: () => {
      for (const listener of unlockListeners) getContext().off('statechange', listener);
      disposeVoices(voices);
    },
  };
}
