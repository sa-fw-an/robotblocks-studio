import type { Booking, EndReason, PlainValue } from '@rbs/plugin-api';
import { createEngineState, sendRunMessage } from './engine-state';
import type { EngineState, RunMessage, RunParts } from './engine-state';
import { prepareRun, startPlayRun } from './run-start';
import { runThread } from './run-thread';
import { nextThread } from './scheduler';
import { startTriggeredStacksFromOutside } from './threads';

const DEFAULT_MAX_TIME_SECONDS = 600; // 06 §16
const DEFAULT_MAX_BLOCKS = 5_000_000; // 06 §16

export type HeadlessInput = { at: number; trigger: string; data: PlainValue };

export type HeadlessOptions = {
  seed: number;
  maxTime?: number;
  maxBlocks?: number;
  // Outside triggers only happen if they are listed here (06 §16).
  inputs?: readonly HeadlessInput[];
};

export type HeadlessResult = {
  messages: RunMessage[];
  errors: RunMessage[];
  bookings: Booking[];
  endReason: EndReason;
  endTime: number;
};

/** A headless run whose plugins are ready: what it has sent so far, and its engine state. */
export type PreparedRun = { state: EngineState; messages: RunMessage[] };

// No real clock: time jumps straight to the next waiting thread (06 §16).
function runToEnd(state: EngineState, options: HeadlessOptions): EndReason {
  const inputs = [...(options.inputs ?? [])].sort((first, second) => first.at - second.at);
  const maxTime = options.maxTime ?? DEFAULT_MAX_TIME_SECONDS;
  for (;;) {
    const thread = nextThread(state);
    const input = inputs[0];
    if (input !== undefined && (thread === undefined || input.at <= thread.time)) {
      inputs.shift();
      state.currentTime = input.at;
      startTriggeredStacksFromOutside(state, input.trigger, input.data, { time: input.at });
      continue;
    }
    if (thread === undefined) return 'finished';
    if (thread.time > maxTime) return 'timeLimit';
    runThread(state, thread);
    if (state.blocksAllowed === 0) return 'blockLimit';
  }
}

/** The waiting part of a headless run: every plugin gets ready, like loading sounds (06 §3). */
export async function prepareHeadless(parts: RunParts): Promise<PreparedRun> {
  const messages: RunMessage[] = [];
  const state = createEngineState({
    ...parts,
    sendMessage: (message) => messages.push(message),
    pauseRun: () => undefined,
    bookHighlight: () => undefined,
  });
  await prepareRun(state, { isHeadless: true });
  return { state, messages };
}

/** The rest of a headless run, with no waiting at all, so nothing else runs while it goes (06 §16). */
export function finishHeadless(prepared: PreparedRun, options: HeadlessOptions): HeadlessResult {
  const { state, messages } = prepared;
  startPlayRun(state, options.seed, true);
  state.blocksAllowed = options.maxBlocks ?? DEFAULT_MAX_BLOCKS;
  const reason = runToEnd(state, options);
  const errors = messages.filter((message) => message.name === 'run.blockFailed');
  const result = { messages, errors, bookings: state.bookings, endTime: state.latestTime };
  if (reason !== 'finished') return { ...result, endReason: reason };
  sendRunMessage(state, 'run.finished', {}, { runTime: state.latestTime });
  return { ...result, endReason: errors.length > 0 ? 'error' : 'finished' };
}

export async function runHeadless(
  parts: RunParts,
  options: HeadlessOptions,
): Promise<HeadlessResult> {
  return finishHeadless(await prepareHeadless(parts), options);
}
