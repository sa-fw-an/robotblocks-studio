import type { MayPause, ThreadId } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';

const CHECK_EVERY_SECONDS = 1 / 60; // 06 §7.3

export function* waitUntil(runTime: number): MayPause<void> {
  yield { kind: 'until', time: runTime };
}

export function* waitUntilTrue(thread: Thread, check: () => boolean): MayPause<void> {
  while (!check()) yield { kind: 'until', time: thread.time + CHECK_EVERY_SECONDS };
}

// With nothing left to wait for, carry on at once without giving up the turn (06 §6.4).
export function* waitForThreads(state: EngineState, ids: readonly ThreadId[]): MayPause<void> {
  if (ids.some((id) => state.threads.has(id))) yield { kind: 'threads', ids };
}
