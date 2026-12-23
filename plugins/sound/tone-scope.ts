import { getContext } from 'tone';
import type { Gain } from 'tone';
import type { ThreadId } from '@rbs/plugin-api';
import type { SoundScopeService } from './services';

// About 46 ms at 44.1 kHz: a few waves of a low note.
const WAVE_SAMPLES = 2048;

/** The `sound.scope` service, and a way to let go of it when the plugin is switched off. */
export type SoundScope = SoundScopeService & { dispose(): void };

function startAnalyser(threadOutput: Gain): AnalyserNode {
  const analyser = getContext().rawContext.createAnalyser();
  analyser.fftSize = WAVE_SAMPLES;
  threadOutput.connect(analyser);
  return analyser;
}

function readAnalyser(analyser: AnalyserNode): Float32Array {
  const wave = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(wave);
  return wave;
}

/** Makes the scope over each thread's gain: one analyser per turtle. A thread's analyser is made the first time a tool reads it, so a run alone never makes one. */
export function makeSoundScope(threadOutputs: ReadonlyMap<ThreadId, Gain>): SoundScope {
  const analysers = new Map<Gain, AnalyserNode>();
  const letGoOfEnded = () => {
    const kept = new Set(threadOutputs.values());
    for (const [threadOutput, analyser] of analysers) {
      if (kept.has(threadOutput)) continue;
      analyser.disconnect();
      analysers.delete(threadOutput);
    }
  };
  return {
    readWaves: () => {
      letGoOfEnded();
      return [...threadOutputs].map(([thread, threadOutput]) => {
        const analyser = analysers.get(threadOutput) ?? startAnalyser(threadOutput);
        analysers.set(threadOutput, analyser);
        return { thread, wave: readAnalyser(analyser) };
      });
    },
    dispose: () => {
      for (const analyser of analysers.values()) analyser.disconnect();
      analysers.clear();
    },
  };
}
