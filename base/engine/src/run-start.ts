import type { PlainObject, RunInfo } from '@rbs/plugin-api';
import { makeSharedMemory, sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import { createRandom } from './random';
import { findPlayStacks } from './stack-lookup';
import { startThreadFromOutside } from './threads';

// The run waits for every plugin to get ready, like loading sounds.
export async function prepareRun(state: EngineState, run: RunInfo): Promise<void> {
  await Promise.all(
    state.plugins.map(
      (plugin) =>
        plugin.contents.run?.prepare?.(state.apiFor(plugin.name), run) ?? Promise.resolve(),
    ),
  );
}

// Thread ids, turns and the random numbers start again on every run.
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

// Play's steps 3 to 7: clear, reset, start the Play stacks in stack order.
export function startPlayRun(state: EngineState, seed: number, run: RunInfo): void {
  clearThreads(state, seed);
  state.sharedMemory = makeSharedMemory(state.memories);
  for (const plugin of state.plugins) {
    plugin.contents.run?.reset?.(state.apiFor(plugin.name), run);
  }
  for (const top of findPlayStacks(state)) startThreadFromOutside(state, { top, time: 0 });
  const data: PlainObject = run.isNextPass === true ? { isNextPass: true } : {};
  sendRunMessage(state, 'run.started', data, { runTime: 0 });
}
