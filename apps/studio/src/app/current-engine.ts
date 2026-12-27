import type { RunEngine } from '@rbs/app';
import type { PluginSet } from './plugin-set';

/** Run controls that always reach the Engine of the newest rebuild, since each rebuild makes a new one. */
export function followCurrentEngine(pluginSet: Pick<PluginSet, 'read' | 'whenBuilt'>): RunEngine {
  const engine = () => pluginSet.read().base.engine;
  let stopCount = 0;
  // While plugins load, the old set's plugins are already stopped, so a run waits for the new Engine.
  // Stop pressed meanwhile cancels the run that waits: then this gives false.
  async function isStillWantedOnceBuilt(): Promise<boolean> {
    const stopsBefore = stopCount;
    await pluginSet.whenBuilt();
    return stopCount === stopsBefore;
  }
  return {
    status: () => engine().status(),
    play: async (seed, options) => {
      if (await isStillWantedOnceBuilt()) await engine().play(seed, options);
    },
    playFrom: async (from) => {
      if (!(await isStillWantedOnceBuilt())) return 'cancelled';
      return engine().playFrom(from);
    },
    loopedBlock: () => engine().loopedBlock(),
    clickStack: async (top, seed) => {
      if (await isStillWantedOnceBuilt()) await engine().clickStack(top, seed);
    },
    step: async (seed) => {
      if (await isStillWantedOnceBuilt()) await engine().step(seed);
    },
    stop: () => {
      stopCount += 1;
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
