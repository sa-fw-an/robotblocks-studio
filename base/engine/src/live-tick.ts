import { sendRunMessage } from './engine-state';
import { dueRunTime, freezeAtRunTime, horizonRunTime, LOOK_AHEAD_SECONDS } from './live-run';
import type { LiveRun } from './live-run';
import { runThread } from './run-thread';
import { nextThread } from './scheduler';
import { isListening } from './stack-lookup';
import type { Thread } from './thread';
import { showDueDrawings } from './visual-queue';

const TICK_BUDGET_MILLISECONDS = 8; // 06 §9, not final

// If the next thread is already in the past, the whole run slides later together (07 §4.3).
function catchUpIfBehind(live: LiveRun): void {
  const next = nextThread(live.state);
  if (next === undefined) return;
  const gap = live.runClock.now() - (next.time + live.offset);
  if (gap <= 0) return;
  live.offset += gap;
  live.parts.sendMessage({ sender: 'time', name: 'time.behind', data: { seconds: gap } });
}

function runToHorizon(live: LiveRun): void {
  const horizon = horizonRunTime(live);
  const tickStart = performance.now();
  while (live.status === 'running' && live.holds === 0) {
    const thread = nextThread(live.state);
    if (thread === undefined || thread.time > horizon) return;
    runThread(live.state, thread);
    // A loop with no waits can never freeze the page: stop when the budget is used (06 §9).
    if (performance.now() - tickStart >= TICK_BUDGET_MILLISECONDS) return;
  }
}

// Runs the next block in sort order, in whichever thread, then holds again (06 §11).
export function runOneBlock(live: LiveRun): void {
  const { state } = live;
  state.blocksAllowed = 1;
  // An empty loop waits without entering a block, so each thread gets one go per step at most.
  const triedThreads = new Set<Thread>();
  let thread = nextThread(state);
  while (thread !== undefined && state.blocksAllowed === 1 && !triedThreads.has(thread)) {
    triedThreads.add(thread);
    // Its sounds happen right away: Step moves the offset, never run time (07 §4.4).
    live.offset = live.runClock.now() + LOOK_AHEAD_SECONDS - thread.time;
    freezeAtRunTime(live, thread.time);
    runThread(state, thread);
    thread = nextThread(state);
  }
  state.blocksAllowed = 0;
}

function runSlowStep(live: LiveRun, slowSeconds: number): void {
  const now = live.runClock.now();
  if (now - live.lastSlowStep < slowSeconds) return;
  live.lastSlowStep = now;
  runOneBlock(live);
}

// Finish once nothing is left to run or listen for, and the last booked moment is heard (06 §3).
// Heard means out of the speakers, so the last drawing is due too (07 §5).
export function finishIfDone(live: LiveRun): void {
  const { state } = live;
  if (live.status === 'stopped' || state.threads.size > 0 || isListening(state)) return;
  const heardAt = state.latestTime + live.offset + live.runClock.outputDelay();
  if (live.runClock.now() < heardAt) return;
  // Shown now, not on the next screen frame, so "finished" never comes before the picture.
  showDueDrawings(live.visuals, dueRunTime(live));
  live.status = 'stopped';
  live.parts.timer.stop();
  sendRunMessage(state, 'run.finished', {}, { runTime: state.latestTime });
}

export function tick(live: LiveRun): void {
  if (live.status !== 'running' || live.holds > 0) return;
  if (live.slowSeconds === undefined) {
    catchUpIfBehind(live);
    runToHorizon(live);
  } else {
    runSlowStep(live, live.slowSeconds);
  }
  finishIfDone(live);
}
