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
  pausedAt: number;
  slowSeconds: number | undefined;
  lastSlowStep: number;
  visuals: VisualQueue;
  // Goes up on every Stop and click, so a start still waiting for `prepare` knows it was cancelled.
  runNumber: number;
};

// While paused the offset only catches up on Resume, so the paused time must not count (07 §3.2).
function runClockNow(live: LiveRun): number {
  return live.status === 'paused' ? live.pausedAt : live.runClock.now();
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
