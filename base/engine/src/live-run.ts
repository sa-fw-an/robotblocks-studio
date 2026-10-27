import type { Clock } from '@rbs/plugin-api';
import type { WakeUpTimer } from './clock';
import type { EngineState, RunMessage, RunParts } from './engine-state';
import type { VisualQueue } from './visual-queue';

export const LOOK_AHEAD_SECONDS = 0.1; // 07 §4.1

export type RunStatus = 'stopped' | 'running' | 'paused';

export type EngineParts = RunParts & {
  sendMessage(message: RunMessage): void;
  // The base clock in the app, the test clock in tests (07 §3.1).
  clock: Clock;
  timer: WakeUpTimer;
};

// A run in the app: the engine state plus the clock, the offset and the controls (06 §9, §11).
export type LiveRun = {
  state: EngineState;
  parts: EngineParts;
  status: RunStatus;
  runClock: Clock;
  providedClock: Clock | undefined;
  // Clock time = run time + offset. Pause, Step and Slow only move this (07 §3.2).
  offset: number;
  // The clock time where run time stops while paused or held: the offset catches up from here.
  frozenAt: number;
  // How many plugins are holding the run while something loads (07 §10.2).
  holds: number;
  slowSeconds: number | undefined;
  lastSlowStep: number;
  visuals: VisualQueue;
  // Goes up on every Stop and click, so a start still waiting for `prepare` knows it was cancelled.
  runNumber: number;
  // True while a start waits for `prepare`, so Stop can let plugins close what they opened (06 §17).
  isPreparing: boolean;
};

// Pause and holds both stop run time; the offset catches up once neither is left (07 §3.2, §10.2).
function isFrozen(live: LiveRun): boolean {
  return live.status === 'paused' || live.holds > 0;
}

// Call before pausing or holding: remembers when run time stopped.
export function freezeRunTime(live: LiveRun): void {
  if (!isFrozen(live)) live.frozenAt = live.runClock.now();
}

// Call after resuming or letting go: every thread moves on together by the frozen time (07 §3.2).
export function thawRunTime(live: LiveRun): void {
  if (!isFrozen(live)) live.offset += live.runClock.now() - live.frozenAt;
}

// None while held. In Slow mode none either: each slow step allows one (06 §11).
export function freeBlocks(live: LiveRun): number {
  return live.slowSeconds === undefined && live.holds === 0 ? Infinity : 0;
}

// Step stops run time at the stepped block, so its highlight and drawing show right away (06 §11).
export function freezeAtRunTime(live: LiveRun, runTime: number): void {
  live.frozenAt = runTime + live.offset;
}

// While frozen the offset only catches up later, so the frozen time must not count (07 §3.2).
function runClockNow(live: LiveRun): number {
  return isFrozen(live) ? live.frozenAt : live.runClock.now();
}

export function runTimeNow(live: LiveRun): number {
  return runClockNow(live) - live.offset;
}

// The horizon: the run time of clock now plus the look-ahead (07 §4.1).
export function horizonRunTime(live: LiveRun): number {
  return runClockNow(live) + LOOK_AHEAD_SECONDS - live.offset;
}

// Due once the clock passes its time plus the output delay, so the picture waits for the sound (07 §5).
export function dueRunTime(live: LiveRun): number {
  return runClockNow(live) - live.runClock.outputDelay() - live.offset;
}
