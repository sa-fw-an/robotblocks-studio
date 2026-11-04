import type { SentMessage } from './messages';
import type { PlainValue } from './plain-value';

/** One thing a plugin would have played or drawn, kept by a headless render instead (07 §13.2). */
export type Booking = {
  // A full name owned by the plugin that recorded it, like `stage.drawing`.
  name: string;
  runTime: number;
  data: PlainValue;
};

/** How to run a headless render. The seed defaults to the project's `app.seed`, else 0 (06 §10, §16). */
export type RenderOptions = {
  seed?: number;
  // Seconds of run time. A program with `forever` is cut here (06 §16).
  maxTime?: number;
};

/** Why a headless run ended (06 §16). */
export type EndReason = 'finished' | 'timeLimit' | 'blockLimit' | 'error';

/** Everything a headless render booked and sent, in order. Exporters read this, so they match live play (07 §13.2). */
export type HeadlessRender = {
  bookings: Booking[];
  // Every message with its run time, including `run.blockFailed` for each error.
  messages: SentMessage[];
  endReason: EndReason;
  // The run time the last thread reached, in seconds.
  endTime: number;
};
