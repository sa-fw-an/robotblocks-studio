import { sendRunMessage } from './engine-state';
import type { LiveRun } from './live-run';
import { WHOLE_RUN } from './part';
import { endThread } from './threads';
import { clearVisualQueue, showDueDrawings } from './visual-queue';

function runStoppedHooks(live: LiveRun): void {
  for (const plugin of live.state.plugins) {
    plugin.contents.run?.stopped?.(live.state.apiFor(plugin.name));
  }
}

/** The run is over, so the next one is heard from its start, unless it asks for a part again. */
export function forgetPart(live: LiveRun): void {
  live.part = WHOLE_RUN;
  live.loop = undefined;
  live.catchUpBegan = undefined;
}

export function stop(live: LiveRun): void {
  live.runNumber += 1;
  live.cancelSearch?.();
  // A camera or microphone asked for during `prepare` must be let go too.
  if (live.isPreparing) {
    live.isPreparing = false;
    runStoppedHooks(live);
  }
  if (live.status === 'stopped') return;
  for (const thread of [...live.state.threads.values()]) endThread(live.state, thread);
  // Sprites have already moved to where their booked drawings end, so the picture catches up now.
  showDueDrawings(live.visuals, Infinity);
  runStoppedHooks(live);
  live.status = 'stopped';
  forgetPart(live);
  clearVisualQueue(live.visuals);
  live.parts.timer.stop();
  sendRunMessage(live.state, 'run.stopped', {});
}
