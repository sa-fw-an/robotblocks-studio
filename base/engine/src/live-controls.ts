import type { BlockId, Clock, PlainValue } from '@rbs/plugin-api';
import { sendRunMessage } from './engine-state';
import {
  freeBlocks,
  freezeAtRunTime,
  freezeRunTime,
  horizonRunTime,
  LOOK_AHEAD_SECONDS,
  runTimeNow,
  thawRunTime,
} from './live-run';
import type { LiveRun } from './live-run';
import { finishIfDone, runOneBlock, tick } from './live-tick';
import { clearThreads, prepareRun, startPlayRun } from './run-start';
import { isToolStack } from './stack-lookup';
import { clearVisualQueue } from './visual-queue';
import { endThread, startThreadFromOutside, startTriggeredStacksFromOutside } from './threads';

// The clock is picked at the start of each run; an audio clock that isn't ready falls back (07 §3.1).
async function chooseClock(live: LiveRun): Promise<Clock> {
  const provided = live.providedClock;
  if (provided !== undefined && (await provided.ready())) return provided;
  return live.parts.clock;
}

// Gives false when Stop was pressed while the plugins were getting ready (06 §17).
async function getReady(live: LiveRun): Promise<boolean> {
  const runNumber = live.runNumber;
  live.isPreparing = true;
  await prepareRun(live.state, { isHeadless: false });
  const clock = await chooseClock(live);
  if (runNumber !== live.runNumber) return false;
  live.isPreparing = false;
  live.runClock = clock;
  return true;
}

function beginRun(live: LiveRun): void {
  live.status = 'running';
  live.holds = 0;
  // Run time 0 is clock now plus the look-ahead (07 §3.2).
  live.offset = live.runClock.now() + LOOK_AHEAD_SECONDS;
  live.state.blocksAllowed = freeBlocks(live);
  live.parts.timer.start(() => {
    tick(live);
  });
}

function runStoppedHooks(live: LiveRun): void {
  for (const plugin of live.state.plugins) {
    plugin.contents.run?.stopped?.(live.state.apiFor(plugin.name));
  }
}

export function stop(live: LiveRun): void {
  live.runNumber += 1;
  // A camera or microphone asked for during `prepare` must be let go too (04 §11.6).
  if (live.isPreparing) {
    live.isPreparing = false;
    runStoppedHooks(live);
  }
  if (live.status === 'stopped') return;
  for (const thread of [...live.state.threads.values()]) endThread(live.state, thread);
  runStoppedHooks(live);
  live.status = 'stopped';
  clearVisualQueue(live.visuals);
  live.parts.timer.stop();
  sendRunMessage(live.state, 'run.stopped', {});
}

// Play while running restarts the run (06 §3).
export async function play(live: LiveRun, seed: number): Promise<void> {
  stop(live);
  if (!(await getReady(live))) return;
  // Cleared before the reset hooks run, so what they book for run time 0 still shows.
  clearVisualQueue(live.visuals);
  startPlayRun(live.state, seed, false);
  beginRun(live);
}

// A clicked stack joins a run at the horizon, or starts a new run that keeps shared memory (06 §3).
export async function clickStack(live: LiveRun, top: BlockId, seed: number): Promise<void> {
  if (isToolStack(live.state, top)) return;
  if (live.status !== 'stopped') {
    startThreadFromOutside(live.state, { top, time: horizonRunTime(live) });
    return;
  }
  // The newest start wins: this cancels a Play still getting ready, as Play cancels a click (06 §3).
  live.runNumber += 1;
  if (!(await getReady(live))) return;
  clearVisualQueue(live.visuals);
  clearThreads(live.state, seed);
  startThreadFromOutside(live.state, { top, time: 0 });
  sendRunMessage(live.state, 'run.started', {}, { runTime: 0 });
  beginRun(live);
}

export function pause(live: LiveRun): void {
  if (live.status !== 'running') return;
  freezeRunTime(live);
  live.status = 'paused';
  live.state.blocksAllowed = 0;
  sendRunMessage(live.state, 'run.paused', {});
}

export function resume(live: LiveRun): void {
  if (live.status !== 'paused') return;
  live.status = 'running';
  live.state.blocksAllowed = freeBlocks(live);
  thawRunTime(live);
  sendRunMessage(live.state, 'run.resumed', {});
}

// Step while stopped starts a run held before its first block (06 §11).
export async function step(live: LiveRun, seed: number): Promise<void> {
  if (live.status === 'stopped') {
    await play(live, seed);
    pause(live);
    freezeAtRunTime(live, 0);
    return;
  }
  pause(live);
  // While something loads, Step only pauses, so no block runs before it is ready (07 §10.2).
  if (live.holds > 0) return;
  runOneBlock(live);
  finishIfDone(live);
}

export function setSlow(live: LiveRun, secondsPerBlock: number | undefined): void {
  live.slowSeconds = secondsPerBlock;
  if (live.status === 'running') live.state.blocksAllowed = freeBlocks(live);
}

// Outside triggers start at the horizon; an earlier `at` becomes the current run time (07 §3.2).
export function triggerFromOutside(
  live: LiveRun,
  name: string,
  data: PlainValue,
  options: { at?: number; home?: BlockId } = {},
): void {
  if (live.status === 'stopped') return;
  const time =
    options.at === undefined ? horizonRunTime(live) : Math.max(options.at, runTimeNow(live));
  startTriggeredStacksFromOutside(live.state, name, data, { time, home: options.home });
}
