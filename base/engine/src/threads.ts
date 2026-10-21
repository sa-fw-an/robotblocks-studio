import type { BlockId, PlainObject, PlainValue, ThreadId, ThreadInfo } from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import { sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import { findTriggeredStacks, readThreadName } from './stack-lookup';
import type { Thread } from './thread';

const MAX_THREADS = 500; // 06 §12

export type ThreadStart = {
  top: BlockId;
  time: number;
  starter?: Thread;
  helperOwner?: ThreadId;
};

function makeThreadMemory(
  state: EngineState,
  info: ThreadInfo,
  starter: Thread | undefined,
): Map<string, PlainObject> {
  const memories = new Map<string, PlainObject>();
  for (const [plugin, definition] of state.memories) {
    const first = definition.thread ?? {};
    const memory = typeof first === 'function' ? first(info) : structuredClone(first);
    const starterMemory = starter?.memory.get(plugin);
    for (const field of definition.copyFromStarter ?? []) {
      const value = starterMemory?.[field];
      if (value !== undefined) memory[field] = structuredClone(value);
    }
    memories.set(plugin, memory);
  }
  return memories;
}

// A stack runs as at most one thread; a helper counts per owner (06 §4.1, §5.2).
function findRunningThread(state: EngineState, start: ThreadStart): Thread | undefined {
  for (const thread of state.threads.values()) {
    if (thread.info.stack === start.top && thread.helperOwner === start.helperOwner) return thread;
  }
  return undefined;
}

export function startThread(state: EngineState, start: ThreadStart): Thread {
  const running = findRunningThread(state, start);
  if (running !== undefined) endThread(state, running);
  if (state.threads.size >= MAX_THREADS) throw new BlockFailure('tooManyThreads');
  const info = {
    id: state.nextThreadId++,
    name: readThreadName(state, start.top),
    stack: start.top,
  };
  const thread: Thread = {
    info,
    time: start.time,
    turn: state.nextTurn++,
    memory: makeThreadMemory(state, info, start.starter),
    helperOwner: start.helperOwner,
    generator: undefined,
    waitingFor: undefined,
    isHeld: false,
    hasEnded: false,
    // The loop guard count passes on, so a stack can't dodge it by restarting itself (06 §12).
    blocksSinceWait: start.starter?.blocksSinceWait ?? 0,
    activeBlocks: [],
    calledFrom: [],
  };
  state.threads.set(info.id, thread);
  sendRunMessage(state, 'run.threadStarted', { stack: info.stack, name: info.name }, { thread });
  return thread;
}

function wakeWaiters(state: EngineState, ended: Thread): void {
  for (const waiter of state.threads.values()) {
    if (waiter.waitingFor === undefined) continue;
    if (waiter.waitingFor.some((id) => state.threads.has(id))) continue;
    waiter.waitingFor = undefined;
    waiter.time = Math.max(waiter.time, ended.time);
  }
}

export function endThread(state: EngineState, thread: Thread): void {
  if (thread.hasEnded) return;
  thread.hasEnded = true;
  state.threads.delete(thread.info.id);
  // A thread ended by another one ends at that one's time, not at the time it was waiting for.
  thread.time = Math.min(thread.time, state.currentTime);
  state.latestTime = Math.max(state.latestTime, thread.time);
  for (const helper of [...state.threads.values()]) {
    if (helper.helperOwner === thread.info.id) endThread(state, helper);
  }
  for (const plugin of state.plugins) {
    plugin.contents.run?.threadEnded?.(state.apiFor(plugin.name), thread.info);
  }
  sendRunMessage(state, 'run.threadEnded', { stack: thread.info.stack }, { thread });
  wakeWaiters(state, thread);
}

// When a trigger starts several stacks, they start in stack order (06 §6.1).
export function startTriggeredStacks(
  state: EngineState,
  name: string,
  data: PlainValue,
  start: { time: number; starter?: Thread },
): Thread[] {
  return findTriggeredStacks(state, name, data).map((top) => startThread(state, { top, ...start }));
}
