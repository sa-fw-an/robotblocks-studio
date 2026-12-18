import type { RunEngine } from '@rbs/app';
import type { PluginSet } from './plugin-set';

/** Run controls that always reach the Engine of the newest rebuild, since each rebuild makes a new one. */
export function followCurrentEngine(pluginSet: Pick<PluginSet, 'read' | 'whenBuilt'>): RunEngine {
  const engine = () => pluginSet.read().base.engine;
  // While plugins load, the old set's plugins are already stopped, so a run waits for the new Engine.
  return {
    status: () => engine().status(),
    play: async (seed, options) => {
      await pluginSet.whenBuilt();
      await engine().play(seed, options);
    },
    clickStack: async (top, seed) => {
      await pluginSet.whenBuilt();
      await engine().clickStack(top, seed);
    },
    step: async (seed) => {
      await pluginSet.whenBuilt();
      await engine().step(seed);
    },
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
