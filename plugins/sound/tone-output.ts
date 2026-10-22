import { Gain, getContext, start } from 'tone';
import { RELEASE_SECONDS } from './sound-output';
import type { SoundOutput, VoiceRequest } from './sound-output';
import { disposeToneVoice, startToneVoice } from './tone-synths';
import type { ToneVoice } from './tone-synths';

// Without a click the browser never answers the unlock, so the run goes on silently (07 §11).
const UNLOCK_WAIT_SECONDS = 1;
// Fades instead of cuts, because cutting a sound makes a click (07 §12.1).
const STEAL_FADE_SECONDS = 0.01;
// A voice is let go a little after its fade-out ends, so it is silent by then.
const LET_GO_MARGIN_SECONDS = 0.1;
const MILLISECONDS_PER_SECOND = 1000;

function waitSeconds(seconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, seconds * MILLISECONDS_PER_SECOND);
  });
}

// Tone's own times add its look-ahead, so we read the raw audio time (07 §3.1).
function rawNow(): number {
  return getContext().rawContext.currentTime;
}

function readOutputDelay(): number {
  const rawContext = getContext().rawContext;
  // Safari doesn't report outputLatency yet, and then the delay is 0 (07 §3.1).
  return 'outputLatency' in rawContext ? rawContext.outputLatency : 0;
}

// Safari's audio session is newer than TypeScript's list of browser parts.
type AudioSessionNavigator = Navigator & { audioSession: { type: string } };

function hasAudioSession(browser: Navigator): browser is AudioSessionNavigator {
  return 'audioSession' in browser;
}

async function unlockSound(): Promise<boolean> {
  // "Playback" sound plays even with the iPhone silent switch on, where Safari allows it (07 §11).
  if (hasAudioSession(navigator)) navigator.audioSession.type = 'playback';
  await Promise.race([start(), waitSeconds(UNLOCK_WAIT_SECONDS)]);
  return getContext().state === 'running';
}

// Every sound goes through one master volume, so Stop can fade them all at once (07 §12.3).
type ToneVoices = { master: Gain; playing: Map<number, ToneVoice>; nextVoice: number };

function letGoOfVoice(voices: ToneVoices, id: number): void {
  const voice = voices.playing.get(id);
  if (voice === undefined) return;
  voices.playing.delete(id);
  disposeToneVoice(voice);
}

function startVoice(voices: ToneVoices, request: VoiceRequest): number {
  const id = voices.nextVoice;
  voices.nextVoice += 1;
  voices.playing.set(id, startToneVoice(request, voices.master));
  const silentAt = request.at + request.length + RELEASE_SECONDS + LET_GO_MARGIN_SECONDS;
  getContext().setTimeout(() => {
    letGoOfVoice(voices, id);
  }, silentAt - rawNow());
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

function disposeVoices({ master, playing }: ToneVoices): void {
  for (const voice of playing.values()) disposeToneVoice(voice);
  playing.clear();
  master.dispose();
}

export function makeToneOutput(): SoundOutput {
  const voices: ToneVoices = {
    master: new Gain(1).toDestination(),
    playing: new Map(),
    nextVoice: 0,
  };
  const unlockListeners: (() => void)[] = [];
  return {
    now: rawNow,
    ready: unlockSound,
    outputDelay: readOutputDelay,
    startVoice: (request) => startVoice(voices, request),
    stopVoice: (id, at) => {
      voices.playing.get(id)?.synth.volume.rampTo(-Infinity, STEAL_FADE_SECONDS, at);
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
