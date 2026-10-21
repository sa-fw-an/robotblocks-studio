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

export function makeToneOutput(): SoundOutput {
  const master = new Gain(1).toDestination();
  const synths = new Map<number, Synth>();
  let nextVoice = 0;

  function startVoice(hz: number, at: number, length: number): number {
    const voice = nextVoice;
    nextVoice += 1;
    const synth = new Synth().connect(master);
    synth.onsilence = () => {
      synth.dispose();
      synths.delete(voice);
    };
    synth.triggerAttackRelease(hz, length, at);
    synths.set(voice, synth);
    return voice;
  }

  function stopVoice(voice: number, at: number): void {
    synths.get(voice)?.volume.rampTo(-Infinity, STEAL_FADE_SECONDS, at);
  }

  function silence(): void {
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

  function dispose(): void {
    for (const synth of synths.values()) synth.dispose();
    synths.clear();
    master.dispose();
  }

  return {
    now: () => getContext().rawContext.currentTime,
    ready: unlockSound,
    outputDelay: readOutputDelay,
    startVoice,
    stopVoice,
    silence,
    dispose,
  };
}
