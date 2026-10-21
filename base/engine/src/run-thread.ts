import type { Pause, Signal } from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import { runStack } from './block-runner';
import { sendRunMessage } from './engine-state';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';
import { endThread } from './threads';

function countFailure(state: EngineState, block: string, code: string): number {
  const key = `${block} ${code}`;
  const count = (state.failureCounts.get(key) ?? 0) + 1;
  state.failureCounts.set(key, count);
  return count;
}

// Only the failing thread ends; everything else keeps going (06 §13).
function failThread(state: EngineState, thread: Thread, error: unknown): void {
  const block = thread.activeBlocks.at(-1)?.block ?? thread.info.stack;
  const failure =
    error instanceof BlockFailure
      ? error
      : new BlockFailure('pluginBug', { detail: String(error) });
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

function takePause(state: EngineState, thread: Thread, pause: Pause): void {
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
  takePause(state, thread, result.value);
}
