import type { BlockId, BlockTime, Booking, EndReason } from '@rbs/plugin-api';
import { createEngineState, sendRunMessage } from './engine-state';
import type { EngineState, Renders, RunMessage, RunParts } from './engine-state';
import { prepareRun, startPlayRun } from './run-start';
import { runThread } from './run-thread';
import { nextThread } from './scheduler';

const DEFAULT_MAX_TIME_SECONDS = 600;
const MAX_BLOCKS = 5_000_000;
// Each message and booking is kept until the end, so more of them could fill the page's memory.
const MOST_KEPT = 2_000_000;

// A headless run has no outside triggers, like key presses: nobody is there to press them.
export type HeadlessOptions = {
  seed: number;
  maxTime?: number;
  maxBlocks?: number;
  timeBlocks?: readonly BlockId[];
};

export type HeadlessResult = {
  messages: RunMessage[];
  errors: RunMessage[];
  bookings: Booking[];
  endReason: EndReason;
  endTime: number;
  blockTimes?: BlockTime[];
};

/** A headless run whose plugins are ready: what it has sent so far, and its engine state. */
export type PreparedRun = { state: EngineState; messages: RunMessage[] };

// A run cut short leaves threads that never ended, so their times count too.
function furthestTime(state: EngineState): number {
  return Math.max(state.latestTime, ...[...state.threads.values()].map((thread) => thread.time));
}

/** Runs the next waiting thread: time jumps straight to it, with no real clock. Gives why the run is over, once it is. */
export function runNextThread(
  { state, messages }: PreparedRun,
  maxTime: number = DEFAULT_MAX_TIME_SECONDS,
): EndReason | undefined {
  const thread = nextThread(state);
  if (thread === undefined) return 'finished';
  if (thread.time > maxTime) return 'timeLimit';
  runThread(state, thread);
  if (state.blocksAllowed === 0 || state.mouthsAllowed <= 0) return 'blockLimit';
  const kept = messages.length + state.bookings.length + state.blockTimes.length;
  return kept > MOST_KEPT ? 'blockLimit' : undefined;
}

function runToEnd(prepared: PreparedRun, maxTime: number | undefined): EndReason {
  for (;;) {
    const reason = runNextThread(prepared, maxTime);
    if (reason !== undefined) return reason;
  }
}

/** Runs blocks for a render, so booking services record instead of playing. */
export function asRender<Result>(renders: Renders, state: EngineState, act: () => Result): Result {
  renders.running = state;
  renders.latest = state;
  try {
    return act();
  } finally {
    renders.running = undefined;
  }
}

/** Starts a prepared headless run's threads, before any block runs. */
export function startHeadless({ state }: PreparedRun, options: HeadlessOptions): void {
  if (options.timeBlocks !== undefined) state.timedBlocks = new Set(options.timeBlocks);
  startPlayRun(state, options.seed, { isHeadless: true });
  const maxBlocks = Math.min(options.maxBlocks ?? MAX_BLOCKS, MAX_BLOCKS);
  state.blocksAllowed = maxBlocks;
  state.mouthsAllowed = maxBlocks;
}

/** The waiting part of a headless run: every plugin gets ready, like loading sounds. */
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

/** The rest of a headless run, with no waiting at all, so nothing else runs while it goes. */
export function finishHeadless(prepared: PreparedRun, options: HeadlessOptions): HeadlessResult {
  const { state, messages } = prepared;
  startHeadless(prepared, options);
  const reason = runToEnd(prepared, options.maxTime);
  const errors = messages.filter((message) => message.name === 'run.blockFailed');
  const maxTime = options.maxTime ?? DEFAULT_MAX_TIME_SECONDS;
  const endTime = Math.min(furthestTime(state), maxTime);
  const { bookings, blockTimes } = state;
  const times = options.timeBlocks === undefined ? {} : { blockTimes };
  const result = { messages, errors, bookings, endTime, ...times };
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
