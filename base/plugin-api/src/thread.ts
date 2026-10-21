import type { PlainObject } from './plain-value';
import type { BlockId } from './project';

/** A thread's id: 1, 2, 3… in the order threads were made in this run, never reused (06 §4). */
export type ThreadId = number;

/** What a block may know about its own thread (06 §4). */
export type ThreadInfo = {
  id: ThreadId;
  name: string;
  // The id of the top block of the stack this thread runs.
  stack: BlockId;
};

/** A plain value a block returns to cut a mouth short, like `'break'` or `{ return: 5 }` (06 §7.2). */
export type Signal = string | PlainObject;

/** What a paused block hands the engine through `yield*`. Blocks never make one; only the engine reads it (06 §7). */
export type Pause = { kind: 'until'; time: number } | { kind: 'threads'; ids: readonly ThreadId[] };

/** A run that may pause: call it with `yield*` (06 §7.1). */
export type MayPause<Result> = Generator<Pause, Result, unknown>;

// A run with no `return` gives back void, so both forms are allowed.
/** What a Command, Holder or End block's run gives back: a signal, or nothing (06 §7.2). */
export type SignalRun = MayPause<Signal | undefined> | MayPause<void>;
