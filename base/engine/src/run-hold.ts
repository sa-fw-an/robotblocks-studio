import { freeBlocks, freezeRunTime, thawRunTime } from './live-run';
import type { LiveRun } from './live-run';

// The hold is counted off before thawing, so time moves on only if no Pause or other hold is left.
function letGoOfHold(live: LiveRun): void {
  live.holds -= 1;
  if (live.status === 'running') live.state.blocksAllowed = freeBlocks(live);
  thawRunTime(live);
}

// The whole run waits, not one thread, so threads stay in sync while something loads (07 §10.2).
export async function holdRunUntil(live: LiveRun, ready: Promise<unknown>): Promise<void> {
  if (live.status === 'stopped') {
    await ready;
    return;
  }
  const runNumber = live.runNumber;
  // Freeze before counting the hold: only the first freeze notes the time, so two holds overlap cleanly.
  freezeRunTime(live);
  live.holds += 1;
  live.state.blocksAllowed = 0;
  try {
    await ready;
  } finally {
    // After Stop, this hold belongs to a run that is gone.
    if (runNumber === live.runNumber) letGoOfHold(live);
  }
}
