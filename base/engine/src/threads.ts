import type { BlockId, PlainObject, PlainValue, ThreadId, ThreadInfo } from '@rbs/plugin-api';
import { BlockFailure, countFailure } from './block-failure';
import { sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import { findTriggeredStacks, readThreadName } from './stack-lookup';
import type { Thread } from './thread';
import { makeThreadStartCtx } from './thread-start-ctx';

const MAX_THREADS = 500;

export type ThreadStart = {
  top: BlockId;
  time: number;
  starter?: Thread;
  helperOwner?: ThreadId;
  home?: BlockId;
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

// A stack runs as at most one thread for each home; a helper counts per owner.
function findRunningThread(state: EngineState, start: ThreadStart): Thread | undefined {
  const home = start.home ?? start.top;
  for (const thread of state.threads.values()) {
    const isSameRun = thread.info.stack === start.top && thread.info.home === home;
    if (isSameRun && thread.helperOwner === start.helperOwner) return thread;
  }
  return undefined;
}

// Restarting a running stack ends it first, so it never adds a thread.
function isOverThreadLimit(state: EngineState, start: ThreadStart): boolean {
  return findRunningThread(state, start) === undefined && state.threads.size >= MAX_THREADS;
}

export function startThread(state: EngineState, start: ThreadStart): Thread {
  if (isOverThreadLimit(state, start)) throw new BlockFailure('tooManyThreads');
  const running = findRunningThread(state, start);
  if (running !== undefined) endThread(state, running);
  const info = {
    id: state.nextThreadId++,
    name: readThreadName(state, start.top),
    stack: start.top,
    home: start.home ?? start.top,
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
    // The loop guard count passes on, so a stack can't dodge it by restarting itself.
    blocksSinceWait: start.starter?.blocksSinceWait ?? 0,
    activeBlocks: [],
    calledFrom: [],
    backwardDepth: 0,
  };
  state.threads.set(info.id, thread);
  for (const plugin of state.plugins) {
    // Most plugins have no hook, so they cost no ctx.
    const run = plugin.contents.run;
    if (run?.threadStarted === undefined) continue;
    run.threadStarted(state.apiFor(plugin.name), makeThreadStartCtx(state, thread, plugin.name));
  }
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
  state.bookHighlight(thread.time, { thread: thread.info.id, block: undefined });
  wakeWaiters(state, thread);
}

// When a trigger starts several stacks, they start in stack order.
export function startTriggeredStacks(
  state: EngineState,
  name: string,
  data: PlainValue,
  start: { time: number; starter?: Thread },
): Thread[] {
  return findTriggeredStacks(state, name, data).map((top) => startThread(state, { top, ...start }));
}

// Play, a click or an outside trigger has no block to fail, so the stack that can't start is named.
export function startThreadFromOutside(state: EngineState, start: ThreadStart): void {
  if (!isOverThreadLimit(state, start)) {
    startThread(state, start);
    return;
  }
  const code = 'tooManyThreads';
  const count = countFailure(state, start.top, code);
  const data = { block: start.top, code, params: {}, calledFrom: [], count };
  sendRunMessage(state, 'run.blockFailed', data, { runTime: start.time });
}

export function startTriggeredStacksFromOutside(
  state: EngineState,
  name: string,
  data: PlainValue,
  start: { time: number; home?: BlockId },
): void {
  for (const top of findTriggeredStacks(state, name, data)) {
    startThreadFromOutside(state, { top, ...start });
  }
}
