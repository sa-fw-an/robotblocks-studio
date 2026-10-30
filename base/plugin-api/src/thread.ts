import type { PlainObject, PlainValue } from './plain-value';
import type { BlockId } from './project';

/** A thread's id: 1, 2, 3… in the order threads were made in this run, never reused (06 §4). */
export type ThreadId = number;

/** What a block may know about its own thread (06 §4). */
export type ThreadInfo = {
  id: ThreadId;
  name: string;
  // The id of the top block of the stack this thread runs.
  stack: BlockId;
  // The stack whose per-stack things in plugins' shared memory this thread uses: its own stack,
  // unless it was started for another one, as v3's listen runs its action on the listening stack.
  home: BlockId;
};

/** Whether a program is running now (06 §11). */
export type RunState = 'stopped' | 'running' | 'paused';

/** A running thread as the Status tool and ensemble see it (06 §5.1, 11 §6.1). */
export type ThreadStatus = ThreadInfo & {
  // The run time it has reached, in seconds.
  time: number;
  // A copy of each thread-memory field a plugin lists in `showInStatus`, by full name like `music.tempo`.
  fields: Record<string, PlainValue>;
};

/** A plain value a block returns to cut a mouth short, like `'break'` or `{ return: 5 }` (06 §7.2). */
export type Signal = string | PlainObject;

/** What a paused block hands the engine through `yield*`. Blocks never make one; only the engine reads it (06 §7). */
export type Pause = { kind: 'until'; time: number } | { kind: 'threads'; ids: readonly ThreadId[] };

/** A run that may pause: call it with `yield*` (06 §7.1). */
export type MayPause<Result> = Generator<Pause, Result, unknown>;

// A run that never pauses has no `yield`, and lint bans a generator without one, so it may return straight away.
/** What a block's run gives back: its result now, or a generator to call with `yield*` if it may pause (06 §7.1). */
export type RunResult<Result> = Result | MayPause<Result>;

// A run with no `return` gives back void, so both forms are allowed.
/** What a Command, Holder or End block's run gives back: a signal, or nothing (06 §7.2). */
export type SignalRun = RunResult<Signal | undefined> | RunResult<void>;
