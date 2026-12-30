import type { Clock, ProgramApi, RunState } from '@rbs/plugin-api';
import type { WakeUpTimer } from './clock';
import type { EngineState, RunMessage, RunParts } from './engine-state';
import type { LiveLoop } from './live-loop';
import type { HeardPart } from './part';
import type { VisualQueue } from './visual-queue';

export const LOOK_AHEAD_SECONDS = 0.1;

export type EngineParts = RunParts & {
  sendMessage(message: RunMessage): void;
  // The base clock in the app, the test clock in tests.
  clock: Clock;
  timer: WakeUpTimer;
  // A throwaway copy of the live project, to find in it when a block runs.
  copyProgram(): ProgramApi;
};

// A run in the app: the engine state plus the clock, the offset and the controls.
export type LiveRun = {
  state: EngineState;
  parts: EngineParts;
  status: RunState;
  runClock: Clock;
  providedClock: Clock | undefined;
  // Clock time = run time + offset. Pause, Step and Slow only move this.
  offset: number;
  // The clock time where run time stops while paused or held: the offset catches up from here.
  frozenAt: number;
  // True when run time stopped at a block, by Step or a breakpoint, and not wherever Pause was pressed.
  isFrozenAtBlock: boolean;
  // How many plugins are holding the run while something loads.
  holds: number;
  slowSeconds: number | undefined;
  lastSlowStep: number;
  visuals: VisualQueue;
  // Woken when a visual is booked or run time moves on, so the App needs no screen frames in between.
  frameListeners: Set<() => void>;
  // Goes up on every Stop and click, so a start still waiting for `prepare` knows it was cancelled.
  runNumber: number;
  // True while a start waits for `prepare`, so Stop can let plugins close what they opened.
  isPreparing: boolean;
  // The run time this run is heard for: all of it, except when it starts at a block or loops one.
  part: HeardPart;
  loop: LiveLoop | undefined;
  // The page time when the run began to hurry to the heard part. Undefined once it is there.
  catchUpBegan: number | undefined;
  // How long the last catch-up took, so the next pass of a loop begins early enough.
  catchUpSeconds: number;
  // Ends the search for a block that Play from here waits for.
  cancelSearch: (() => void) | undefined;
};

// Pause and holds both stop run time; the offset catches up once neither is left.
export function isFrozen(live: LiveRun): boolean {
  return live.status === 'paused' || live.holds > 0;
}

/** Tells the App that there may be something to show on the next screen frame. */
export function wakeFrames(live: LiveRun): void {
  for (const listener of live.frameListeners) listener();
}

// Call before pausing or holding: remembers when run time stopped.
export function freezeRunTime(live: LiveRun): void {
  if (isFrozen(live)) return;
  live.frozenAt = live.runClock.now();
  live.isFrozenAtBlock = false;
}

// Call after resuming or letting go: every thread moves on together by the frozen time.
export function thawRunTime(live: LiveRun): void {
  if (isFrozen(live)) return;
  live.offset += live.runClock.now() - live.frozenAt;
  // The next block may be due at that very moment, and its sound needs the look-ahead to be on time.
  if (live.isFrozenAtBlock) live.offset += LOOK_AHEAD_SECONDS;
  wakeFrames(live);
}

// None while held. In Slow mode none either: each slow step allows one, once the run is heard.
export function freeBlocks(live: LiveRun): number {
  if (live.holds > 0) return 0;
  return live.slowSeconds === undefined || live.catchUpBegan !== undefined ? Infinity : 0;
}

// Step and a breakpoint stop run time at their block, so its highlight and drawing show right away.
export function freezeAtRunTime(live: LiveRun, runTime: number): void {
  live.frozenAt = runTime + live.offset;
  live.isFrozenAtBlock = true;
  wakeFrames(live);
}

// While frozen the offset only catches up later, so the frozen time must not count.
function runClockNow(live: LiveRun): number {
  return isFrozen(live) ? live.frozenAt : live.runClock.now();
}

export function runTimeNow(live: LiveRun): number {
  return runClockNow(live) - live.offset;
}

// The horizon: the run time of clock now plus the look-ahead.
export function horizonRunTime(live: LiveRun): number {
  return runClockNow(live) + LOOK_AHEAD_SECONDS - live.offset;
}

// Due once the clock passes its time plus the output delay, so the picture waits for the sound.
// Frozen at a block there is no wait: the frozen time never gets past the delay.
export function dueRunTime(live: LiveRun): number {
  if (isFrozen(live) && live.isFrozenAtBlock) return runTimeNow(live);
  return runTimeNow(live) - live.runClock.outputDelay();
}
