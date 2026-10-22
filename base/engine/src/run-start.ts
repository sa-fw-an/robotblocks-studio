import type { RunInfo } from '@rbs/plugin-api';
import { makeSharedMemory, sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import { createRandom } from './random';
import { findPlayStacks } from './stack-lookup';
import { startThreadFromOutside } from './threads';

// The run waits for every plugin to get ready, like loading sounds (06 §3 step 2).
export async function prepareRun(state: EngineState, run: RunInfo): Promise<void> {
  await Promise.all(
    state.plugins.map(
      (plugin) =>
        plugin.contents.run?.prepare?.(state.apiFor(plugin.name), run) ?? Promise.resolve(),
    ),
  );
}

// Thread ids, turns and the random numbers start again on every run (06 §3).
export function clearThreads(state: EngineState, seed: number): void {
  state.threads.clear();
  state.nextThreadId = 1;
  state.nextTurn = 1;
  state.currentTime = 0;
  state.latestTime = 0;
  state.failureCounts.clear();
  state.runEdits = 0;
  state.random = createRandom(seed);
}

// Play's steps 3 to 7: clear, reset, start the Play stacks in stack order (06 §3).
export function startPlayRun(state: EngineState, seed: number, isHeadless: boolean): void {
  clearThreads(state, seed);
  state.sharedMemory = makeSharedMemory(state.memories);
  for (const plugin of state.plugins) {
    plugin.contents.run?.reset?.(state.apiFor(plugin.name), { isHeadless });
  }
  for (const top of findPlayStacks(state)) startThreadFromOutside(state, { top, time: 0 });
  sendRunMessage(state, 'run.started', {}, { runTime: 0 });
}
