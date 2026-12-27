import type { MayPause } from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';

// More than a real stack needs, and few enough that a `forever` inside soon turns red.
const MOST_PAUSES = 100_000;

// A copy that hears and changes nothing outside: no messages, highlights, pauses or edit steps.
function copyRun(state: EngineState, thread: Thread, plugin: string) {
  // Copied together, because shared memory may hold this thread's memory too.
  const copied = structuredClone({ memory: thread.memory, shared: state.sharedMemory });
  const quietThread: Thread = { ...thread, memory: copied.memory };
  const threads = new Map([...state.threads].map(([id, other]) => [id, { ...other }]));
  threads.set(thread.info.id, quietThread);
  const program = state.program ?? state.apiFor(plugin).program;
  const quietState: EngineState = {
    ...state,
    sharedMemory: copied.shared,
    threads,
    random: state.random.copy(),
    program: { ...program, apply: () => undefined },
    bookings: [],
    timedBlocks: new Set(),
    blocksAllowed: Infinity,
    pauseAt: new Set(),
    sendMessage: () => undefined,
    pauseRun: () => undefined,
    bookHighlight: () => undefined,
  };
  return { quietState, quietThread };
}

// `blocksSinceWait` is never put back to 0 here, so once the loop guard is reached every block counts as a pause.
function runWithoutWaiting<Result>(thread: Thread, running: MayPause<Result>): Result {
  for (let pauses = 0; pauses < MOST_PAUSES; pauses++) {
    const step = running.next();
    if (step.done === true) return step.value;
    if (step.value.kind === 'until') thread.time = Math.max(thread.time, step.value.time);
  }
  throw new BlockFailure('neverEnds');
}

// Each plugin sets its own things aside, and gives back how to put them back.
function setPluginsAside(state: EngineState): (() => void)[] {
  return state.plugins.flatMap(({ name, contents }) => {
    const putBack = contents.run?.rehearse?.(state.apiFor(name));
    return putBack === undefined ? [] : [putBack];
  });
}

/** Runs `act` to its end on a copy of this thread, then throws the copy away. Services record into it, as in a headless render. */
export function rehearse<Result>(
  state: EngineState,
  thread: Thread,
  plugin: string,
  act: (state: EngineState, thread: Thread) => MayPause<Result>,
): Result {
  const { quietState, quietThread } = copyRun(state, thread, plugin);
  const { renders } = state;
  const outer = renders.running;
  const putBacks = setPluginsAside(state);
  renders.running = quietState;
  try {
    return runWithoutWaiting(quietThread, act(quietState, quietThread));
  } finally {
    renders.running = outer;
    for (const putBack of putBacks) putBack();
    // The blocks count for the real thread, so a loop that measures again and again still lets the page breathe.
    thread.blocksSinceWait = quietThread.blocksSinceWait;
  }
}
