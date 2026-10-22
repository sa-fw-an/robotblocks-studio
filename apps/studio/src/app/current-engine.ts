import type { RunEngine } from '@rbs/app';
import type { PluginSet } from './plugin-set';

/** Run controls that always reach the Engine of the newest rebuild, since each rebuild makes a new one (03 §11.2). */
export function followCurrentEngine(pluginSet: PluginSet): RunEngine {
  const engine = () => pluginSet.read().base.engine;
  return {
    status: () => engine().status(),
    play: (seed) => engine().play(seed),
    clickStack: (top, seed) => engine().clickStack(top, seed),
    step: (seed) => engine().step(seed),
    stop: () => {
      engine().stop();
    },
    pause: () => {
      engine().pause();
    },
    resume: () => {
      engine().resume();
    },
    setSlow: (secondsPerBlock) => {
      engine().setSlow(secondsPerBlock);
    },
  };
}
