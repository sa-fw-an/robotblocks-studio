import { horizonRunTime } from './live-run';
import type { LiveRun } from './live-run';
import { nextThread } from './scheduler';
import type { Thread } from './thread';

/** The stretch of run time a run is heard for: all of it from Play, less when it starts at a block or loops one. */
export type HeardPart = { startAt: number; endAt: number };

export const WHOLE_RUN: HeardPart = { startAt: 0, endAt: Infinity };

// Two threads reach the same moment by adding up different waits, so their times can differ by a rounding error.
const SAME_MOMENT_SECONDS = 0.001;

export function isBefore(runTime: number, moment: number): boolean {
  return runTime < moment - SAME_MOMENT_SECONDS;
}

/** Whether the run leaves this run time out: it is before the heard part, or from its end on. */
export function isSkipped({ startAt, endAt }: HeardPart, runTime: number): boolean {
  const isTooEarly = startAt > 0 && isBefore(runTime, startAt);
  return isTooEarly || !isBefore(runTime, endAt);
}

/** The thread to run next, or undefined when every one has reached the end of the heard part. */
export function nextThreadInPart({ state, part }: LiveRun): Thread | undefined {
  const next = nextThread(state);
  return next !== undefined && isBefore(next.time, part.endAt) ? next : undefined;
}

/** The latest run time that still belongs to the heard part. */
export function lastMoment({ endAt }: HeardPart): number {
  return endAt - 2 * SAME_MOMENT_SECONDS;
}

/** When a tap or a key press joins the run: the horizon, kept inside the heard part so it is not lost. */
export function joinRunTime(live: LiveRun): number {
  return Math.min(Math.max(horizonRunTime(live), live.part.startAt), lastMoment(live.part));
}
