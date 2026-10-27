import { getContext, getDestination } from 'tone';
import type { SoundScopeService } from './services';

// About 46 ms at 44.1 kHz: a few waves of a low note. v3 kept 8192 samples but showed only the first 1/40.
const WAVE_SAMPLES = 2048;

/** The `sound.scope` service, and a way to let go of it when the plugin is switched off. */
export type SoundScope = SoundScopeService & { dispose(): void };

function startAnalyser(): AnalyserNode {
  const analyser = getContext().rawContext.createAnalyser();
  analyser.fftSize = WAVE_SAMPLES;
  // After the master volume and the limiter, so it shows what is heard (07 §12.3).
  getDestination().connect(analyser);
  return analyser;
}

/** Makes the scope. Its analyser is made the first time a tool reads it, so a run alone never makes one. */
export function makeSoundScope(): SoundScope {
  let analyser: AnalyserNode | undefined;
  return {
    readWave: () => {
      analyser ??= startAnalyser();
      const wave = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(wave);
      return wave;
    },
    dispose: () => {
      analyser?.disconnect();
      analyser = undefined;
    },
  };
}
