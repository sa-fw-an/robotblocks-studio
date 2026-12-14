import type { BlockId, PluginMemory, Value } from '@rbs/plugin-api';

type SwitchState = {
  value: Value;
  isMatched: boolean;
};

/** One action call: the action's top block, its inputs, and the stack depth its blocks run at. */
export type ActionCall = { action: BlockId; inputs: Value[]; depth: number };

type LogicThreadMemory = {
  // "Just for this thread" variables, by name key.
  variables: Record<string, Value>;
  // The action calls this thread is inside, newest last.
  calls: ActionCall[];
  // The `switch` blocks this thread is inside, newest last, so a switch can sit inside a case.
  switches: SwitchState[];
};

// From `listen`: run this action as the home stack's turtle each time this event is broadcast.
type Listener = { event: string; action: string; home: BlockId };

type LogicSharedMemory = {
  variables: Record<string, Value>;
  listeners: Listener[];
  // The names broadcast at the latest run time, for a listen that runs at that same time.
  latestBroadcasts: { time: number; names: string[] };
};

const memory: PluginMemory<LogicThreadMemory, LogicSharedMemory> = {
  thread: { variables: {}, calls: [], switches: [] },
  shared: { variables: {}, listeners: [], latestBroadcasts: { time: 0, names: [] } },
  // Each variable by its name key, so a Status tool holding a `get` block shows it.
  statusFields: (thread, shared) => ({ ...shared.variables, ...thread.variables }),
};

export default memory;
