import type { SentMessage } from './messages';
import type { PlainValue } from './plain-value';
import type { BlockId } from './project';
import type { ThreadId } from './thread';

/** One thing a plugin would have played or drawn, kept by a headless render instead. */
export type Booking = {
  // A full name owned by the plugin that recorded it, like `stage.drawing`.
  name: string;
  runTime: number;
  data: PlainValue;
};

/** How to run a headless render. The seed defaults to the project's `app.seed`, else 0. */
export type RenderOptions = {
  seed?: number;
  // Seconds of run time. A program with `forever` is cut here.
  maxTime?: number;
  // The most blocks to run, for a tool that must answer quickly. It ends with `blockLimit` there. Never more than the base's own limit.
  maxBlocks?: number;
  // Blocks to time: the render gives back every time one of them ran, in `blockTimes`.
  timeBlocks?: readonly BlockId[];
};

/** One run of a block in a render, in seconds of run time. */
export type BlockTime = {
  block: BlockId;
  thread: ThreadId;
  start: number;
  // Undefined when the block never got to its end, as `forever` doesn't, or `stop` cut it short.
  end: number | undefined;
};

/** Why a headless run ended. */
export type EndReason = 'finished' | 'timeLimit' | 'blockLimit' | 'error';

/** Everything a headless render booked and sent, in order. Exporters read this, so they match live play. */
export type HeadlessRender = {
  bookings: Booking[];
  // Every message with its run time, including `run.blockFailed` for each error.
  messages: SentMessage[];
  endReason: EndReason;
  // The run time the last thread reached, in seconds.
  endTime: number;
  // Only when the render was asked to time blocks, in the order they started.
  blockTimes?: BlockTime[];
};
