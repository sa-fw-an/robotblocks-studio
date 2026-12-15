import type { Pause, Signal } from '@rbs/plugin-api';
import { BlockFailure, countFailure } from './block-failure';
import { runStack } from './block-runner';
import { logInDevelopment } from './dev-log';
import { sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';
import { endThread } from './threads';

const STACK_OVERFLOW_MESSAGE = /call stack|too much recursion/i;

// Chrome and Safari throw a RangeError when the stack runs out; Firefox throws an InternalError.
// The message is checked too, because other mistakes, like 'x'.repeat(-1), also throw a RangeError.
function isStackOverflow(error: unknown): boolean {
  const isOverflowKind =
    error instanceof RangeError || (error instanceof Error && error.name === 'InternalError');
  return isOverflowKind && STACK_OVERFLOW_MESSAGE.test(error.message);
}

function toBlockFailure(thread: Thread, error: unknown): BlockFailure {
  if (error instanceof BlockFailure) return error;
  // Deep recursion can run out of stack before the depth limit, depending on the browser.
  if (isStackOverflow(error) && thread.calledFrom.length > 0) return new BlockFailure('tooDeep');
  // The red block shows only the message; the trace goes to the console for the plugin's author.
  logInDevelopment('A block crashed:', error);
  return new BlockFailure('pluginBug', { detail: String(error) });
}

// Only the failing thread ends; everything else keeps going.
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
  // Each real pause gets a new turn number, so ties go to whoever waited first.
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

// Runs one thread until it pauses, ends or fails.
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
