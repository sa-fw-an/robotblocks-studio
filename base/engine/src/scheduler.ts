import type { EngineState } from './engine-state';
import type { Thread } from './thread';

// Earliest time first, then lowest turn number, so every run gives the same order (06 §8).
function comesBefore(first: Thread, second: Thread): boolean {
  if (first.time !== second.time) return first.time < second.time;
  return first.turn < second.turn;
}

export function nextThread(state: EngineState): Thread | undefined {
  let next: Thread | undefined;
  for (const thread of state.threads.values()) {
    if (thread.waitingFor !== undefined) continue;
    if (next === undefined || comesBefore(thread, next)) next = thread;
  }
  return next;
}
