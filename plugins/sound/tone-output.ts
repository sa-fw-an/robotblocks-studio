import { Gain, Synth, getContext, start } from 'tone';
import type { SoundOutput } from './sound-output';

// Without a click the browser never answers the unlock, so the run goes on silently (07 §11).
const UNLOCK_WAIT_SECONDS = 1;
// Fades instead of cuts, because cutting a sound makes a click (07 §12.3).
const STOP_FADE_SECONDS = 0.03;
const STEAL_FADE_SECONDS = 0.01;
const MILLISECONDS_PER_SECOND = 1000;

function waitSeconds(seconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, seconds * MILLISECONDS_PER_SECOND);
  });
}

function readOutputDelay(): number {
  const rawContext = getContext().rawContext;
  // Safari doesn't report outputLatency yet, and then the delay is 0 (07 §3.1).
  return 'outputLatency' in rawContext ? rawContext.outputLatency : 0;
}

async function unlockSound(): Promise<boolean> {
  await Promise.race([start(), waitSeconds(UNLOCK_WAIT_SECONDS)]);
  return getContext().state === 'running';
}

// Every sound goes through one master volume, so Stop can fade them all at once (07 §12.3).
type ToneVoices = { master: Gain; synths: Map<number, Synth>; nextVoice: number };

function startVoice(voices: ToneVoices, hz: number, at: number, length: number): number {
  const voice = voices.nextVoice;
  voices.nextVoice += 1;
  const synth = new Synth().connect(voices.master);
  synth.onsilence = () => {
    synth.dispose();
    voices.synths.delete(voice);
  };
  synth.triggerAttackRelease(hz, length, at);
  voices.synths.set(voice, synth);
  return voice;
}

function stopVoice(voices: ToneVoices, voice: number, at: number): void {
  voices.synths.get(voice)?.volume.rampTo(-Infinity, STEAL_FADE_SECONDS, at);
}

function silenceVoices({ master, synths }: ToneVoices): void {
  const fadingSynths = [...synths.values()];
  synths.clear();
  // Tone's own times add its look-ahead, so give the raw time to fade at once (07 §3.1).
  master.gain.rampTo(0, STOP_FADE_SECONDS, getContext().currentTime);
  void waitSeconds(STOP_FADE_SECONDS).then(() => {
    for (const synth of fadingSynths) synth.dispose();
    master.gain.cancelScheduledValues(getContext().currentTime);
    master.gain.setValueAtTime(1, getContext().currentTime);
  });
}

function disposeVoices({ master, synths }: ToneVoices): void {
  for (const synth of synths.values()) synth.dispose();
  synths.clear();
  master.dispose();
}

export function makeToneOutput(): SoundOutput {
  const voices: ToneVoices = {
    master: new Gain(1).toDestination(),
    synths: new Map(),
    nextVoice: 0,
  };
  return {
    now: () => getContext().rawContext.currentTime,
    ready: unlockSound,
    outputDelay: readOutputDelay,
    startVoice: (hz, at, length) => startVoice(voices, hz, at, length),
    stopVoice: (voice, at) => {
      stopVoice(voices, voice, at);
    },
    silence: () => {
      silenceVoices(voices);
    },
    dispose: () => {
      disposeVoices(voices);
    },
  };
}
