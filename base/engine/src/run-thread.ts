import type { Pause, Signal } from '@rbs/plugin-api';
import { BlockFailure, countFailure } from './block-failure';
import { runStack } from './block-runner';
import { sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';
import { endThread } from './threads';

// Chrome and Safari throw a RangeError when the stack runs out; Firefox throws an InternalError.
function isStackOverflow(error: unknown): boolean {
  return error instanceof RangeError || (error instanceof Error && error.name === 'InternalError');
}

function toBlockFailure(thread: Thread, error: unknown): BlockFailure {
  if (error instanceof BlockFailure) return error;
  // Deep recursion can run out of stack before the depth limit, depending on the browser (06 §12).
  if (isStackOverflow(error) && thread.calledFrom.length > 0) return new BlockFailure('tooDeep');
  return new BlockFailure('pluginBug', { detail: String(error) });
}

// Only the failing thread ends; everything else keeps going (06 §13).
function failThread(state: EngineState, thread: Thread, error: unknown): void {
  const block = thread.activeBlocks.at(-1)?.block ?? thread.info.stack;
  const failure = toBlockFailure(thread, error);
  const data = {
    block,
    code: failure.code,
    params: failure.params,
    calledFrom: [...thread.calledFrom],
    count: countFailure(state, block, failure.code),
  };
  sendRunMessage(state, 'run.blockFailed', data, { thread });
  endThread(state, thread);
}

function applyPause(state: EngineState, thread: Thread, pause: Pause): void {
  if (thread.isHeld) {
    thread.isHeld = false;
    return;
  }
  // Each real pause gets a new turn number, so ties go to whoever waited first (06 §8).
  thread.turn = state.nextTurn++;
  thread.blocksSinceWait = 0;
  if (pause.kind === 'threads') {
    thread.waitingFor = pause.ids;
    return;
  }
  thread.time = Math.max(thread.time, pause.time);
}

function resume(
  state: EngineState,
  thread: Thread,
): IteratorResult<Pause, Signal | undefined> | undefined {
  thread.generator ??= runStack(state, thread, thread.info.stack);
  try {
    return thread.generator.next();
  } catch (error) {
    failThread(state, thread, error);
    return undefined;
  }
}

// Runs one thread until it pauses, ends or fails (06 §8).
export function runThread(state: EngineState, thread: Thread): void {
  state.currentTime = thread.time;
  const result = resume(state, thread);
  if (result === undefined || thread.hasEnded) return;
  if (result.done === true) {
    endThread(state, thread);
    return;
  }
  applyPause(state, thread, result.value);
}
