import type { BlockId, MayPause, PlainObject, Signal, ThreadId, ThreadInfo } from '@rbs/plugin-api';

// A block this thread is inside right now, and the top of the stack it was run from.
type ActiveBlock = { block: BlockId; top: BlockId };

export type Thread = {
  info: ThreadInfo;
  // Where this thread has got to, in run time (06 §4).
  time: number;
  turn: number;
  // Each plugin's thread memory, by plugin name (06 §5).
  memory: Map<string, PlainObject>;
  helperOwner: ThreadId | undefined;
  generator: MayPause<Signal | undefined> | undefined;
  waitingFor: readonly ThreadId[] | undefined;
  // Held by Pause or Step before its next block, so that pause must not change its time or turn.
  isHeld: boolean;
  hasEnded: boolean;
  blocksSinceWait: number;
  activeBlocks: ActiveBlock[];
  // The blocks that ran a stack inside this thread, outermost first (06 §13).
  calledFrom: BlockId[];
  // How many backward mouths this thread is inside. Stacks run inside one run backward too (06 §7.3).
  backwardDepth: number;
};
