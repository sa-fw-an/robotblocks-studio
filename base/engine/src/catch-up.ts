import { freeBlocks, LOOK_AHEAD_SECONDS } from './live-run';
import type { LiveRun } from './live-run';
import { isBefore } from './part';
import { runThread } from './run-thread';
import { nextThread } from './scheduler';

// Longer than a usual tick, since nothing new sounds until it is done, but the page still answers.
const CATCH_UP_BUDGET_MILLISECONDS = 20;
// With less time than this left, the first sounds of the part could be late.
const LEAST_LEFT_SECONDS = 0.02;
const MILLISECONDS_PER_SECOND = 1000;

/** From now on the run hurries, unheard, through everything before the heard part, so memory and drawings are right. */
export function beginCatchUp(live: LiveRun): void {
  live.catchUpBegan = performance.now();
  live.state.blocksAllowed = freeBlocks(live);
}

function endCatchUp(live: LiveRun, began: number): void {
  live.catchUpBegan = undefined;
  live.catchUpSeconds = (performance.now() - began) / MILLISECONDS_PER_SECOND;
  live.state.blocksAllowed = freeBlocks(live);
  const now = live.runClock.now();
  const { startAt } = live.part;
  if (startAt + live.offset < now + LEAST_LEFT_SECONDS) {
    live.offset = now + LOOK_AHEAD_SECONDS - startAt;
  }
}

/** Runs what is before the heard part, for one tick or, for Step, all of it. Does nothing once the run has caught up. */
export function catchUp(live: LiveRun, budget: number = CATCH_UP_BUDGET_MILLISECONDS): void {
  const { state, part, catchUpBegan } = live;
  if (catchUpBegan === undefined) return;
  const tickStart = performance.now();
  // A sound or a page that loads holds the run, which allows no more blocks.
  while (state.blocksAllowed > 0) {
    const thread = nextThread(state);
    if (thread === undefined || !isBefore(thread.time, part.startAt)) {
      endCatchUp(live, catchUpBegan);
      return;
    }
    runThread(state, thread);
    if (performance.now() - tickStart >= budget) return;
  }
}
