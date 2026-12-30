import { catchUp } from './catch-up';
import { sendRunMessage } from './engine-state';
import { followEdits, loopAround, passHorizon } from './live-loop';
import { dueRunTime, freezeAtRunTime, LOOK_AHEAD_SECONDS } from './live-run';
import type { LiveRun } from './live-run';
import { nextThreadInPart } from './part';
import { forgetPart } from './run-stop';
import { runThread } from './run-thread';
import { isListening } from './stack-lookup';
import type { Thread } from './thread';
import { showDueDrawings } from './visual-queue';

const TICK_BUDGET_MILLISECONDS = 8;
// Room for one screen frame on a slow computer.
const FRAME_SECONDS = 0.05;

// If the next thread is already in the past, the whole run slides later together.
function catchUpIfBehind(live: LiveRun): void {
  const next = nextThreadInPart(live);
  if (next === undefined) return;
  const gap = live.runClock.now() - (next.time + live.offset);
  if (gap <= 0) return;
  live.offset += gap;
  live.parts.sendMessage({ sender: 'time', name: 'time.behind', data: { seconds: gap } });
}

function runToHorizon(live: LiveRun): void {
  const horizon = passHorizon(live);
  const tickStart = performance.now();
  while (live.status === 'running' && live.holds === 0) {
    const thread = nextThreadInPart(live);
    if (thread === undefined || thread.time > horizon) return;
    runThread(live.state, thread);
    // A loop with no waits can never freeze the page: stop when the budget is used.
    if (performance.now() - tickStart >= TICK_BUDGET_MILLISECONDS) return;
  }
}

// Runs the next block in sort order, in whichever thread, then holds again.
export function runOneBlock(live: LiveRun): void {
  const { state } = live;
  state.blocksAllowed = 1;
  // An empty loop waits without entering a block, so each thread gets one go per step at most.
  const triedThreads = new Set<Thread>();
  let thread = nextThreadInPart(live);
  while (thread !== undefined && state.blocksAllowed === 1 && !triedThreads.has(thread)) {
    triedThreads.add(thread);
    // Its sounds happen right away: Step moves the offset, never run time.
    live.offset = live.runClock.now() + LOOK_AHEAD_SECONDS - thread.time;
    freezeAtRunTime(live, thread.time);
    runThread(state, thread);
    thread = nextThreadInPart(live);
  }
  state.blocksAllowed = 0;
}

function runSlowStep(live: LiveRun, slowSeconds: number): void {
  const now = live.runClock.now();
  // Each step moves the offset, so a step before the last block has shown would put its light off.
  const shownAfter = LOOK_AHEAD_SECONDS + live.runClock.outputDelay() + FRAME_SECONDS;
  if (now - live.lastSlowStep < Math.max(slowSeconds, shownAfter)) return;
  live.lastSlowStep = now;
  runOneBlock(live);
}

// Finish once nothing is left to run or listen for, and the last booked moment is heard.
// Heard means out of the speakers, so the last drawing is due too.
export function finishIfDone(live: LiveRun): void {
  const { state } = live;
  if (live.status === 'stopped' || live.loop !== undefined) return;
  if (state.threads.size > 0 || isListening(state)) return;
  const heardAt = state.latestTime + live.offset + live.runClock.outputDelay();
  if (live.runClock.now() < heardAt) return;
  // Shown now, not on the next screen frame, so "finished" never comes before the picture.
  showDueDrawings(live.visuals, dueRunTime(live));
  live.status = 'stopped';
  forgetPart(live);
  live.parts.timer.stop();
  sendRunMessage(state, 'run.finished', {}, { runTime: state.latestTime });
}

export function tick(live: LiveRun): void {
  followEdits(live);
  if (live.status !== 'running' || live.holds > 0) return;
  catchUp(live);
  if (live.catchUpBegan !== undefined) return;
  if (live.slowSeconds === undefined) {
    catchUpIfBehind(live);
    runToHorizon(live);
  } else {
    runSlowStep(live, live.slowSeconds);
  }
  loopAround(live);
  finishIfDone(live);
}
