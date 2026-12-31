import type { Engine, PlayFromAnswer } from '@rbs/engine';
import type { Kernel } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockId,
  PlayProjectOptions,
  ProgramApi,
  Project,
  RunState,
} from '@rbs/plugin-api';
import { makeListeners } from '../listeners';

/** The parts of the Engine the run controls use. */
export type RunEngine = Pick<
  Engine,
  | 'play'
  | 'playFrom'
  | 'loopedBlock'
  | 'stop'
  | 'pause'
  | 'resume'
  | 'step'
  | 'setSlow'
  | 'status'
  | 'clickStack'
>;

/** What the run controls show: the run's status, the block that loops, and the seed of the last run. */
type RunView = {
  status: RunState;
  loopedBlock?: BlockId;
  // True from a press until its run goes on: a camera or sounds may take a while to get ready.
  isStarting: boolean;
  // True while it takes long to find when a block runs.
  isFinding?: boolean;
  seed?: number;
};

/** Whether there is a run to stop, one that is still starting included, so Play is Stop. */
export function canStop({ status, isStarting }: RunView): boolean {
  return status !== 'stopped' || isStarting;
}

/** Run state for the window, read from the Engine's messages, plus Play and Step with a seed the App picks. */
export type RunSource = {
  read: () => RunView;
  subscribe: (listener: () => void) => () => void;
  /** Plays with a new seed, or the project's fixed `app.seed`. Gives false, and plays nothing, if no stack starts on Play. Does nothing while an export works. */
  play: () => Promise<boolean>;
  /** Plays from the moment a block first runs, or loops the block, and says how that went. Picks a seed as Play does. */
  playFrom: (block: BlockId, isLooping: boolean) => Promise<PlayFromAnswer>;
  /** Calls `listener` each time `play` starts the project, before its blocks run. Gives back a function that stops listening. */
  listenForPlay: (listener: () => void) => () => void;
  /** Calls `listener` with each block that fails in a run. Gives back a function that stops listening. */
  listenForFailedBlocks: (listener: (block: BlockId) => void) => () => void;
  /** Stops the run, or the one still starting. */
  stop: () => void;
  /** Whether the project has a stack that starts on Play. */
  hasPlayStack: () => boolean;
  /** Plays a throwaway program, as a tool's own Play does, pausing at the `pauseAt` blocks. Gives false, and plays nothing, if no stack in it starts on Play. */
  playProgram: (program: ProgramApi, options?: PlayProjectOptions) => Promise<boolean>;
  /** Step starts a run when stopped, so it picks a seed as Play does. */
  step: () => Promise<void>;
  /** Runs one stack, as a tap on it does. When stopped it starts a run, so it picks a seed as Play does. A loose value block runs nothing. */
  runStack: (top: BlockId) => Promise<void>;
  /** Stops the run, then keeps Play, Step and taps from starting one until `work` is done, as an export needs. */
  whileExporting: <Result>(work: () => Promise<Result>) => Promise<Result>;
  /** Whether a run is going and the project holds a block that reads keys, so Space goes to the program. */
  isReadingKeys: () => boolean;
};

/** What `connectRun` needs: the Engine, the base's messages, the project, and the block definitions. */
export type RunParts = {
  engine: RunEngine;
  messages: Pick<Kernel['messages'], 'on'>;
  readProject: () => Project;
  findBlock: (fullName: string) => BlockDefinition | undefined;
};

const RUN_MESSAGES = ['run.started', 'run.stopped', 'run.finished', 'run.paused', 'run.resumed'];

// Most blocks are found sooner than this, and words that flash by only disturb.
const FINDING_SHOWS_MILLISECONDS = 300;

// Page randomness is fine here: the seed only has to differ between runs.
function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

function chooseSeed(project: Project): number {
  const fixedSeed = project.settings.app?.seed;
  return typeof fixedSeed === 'number' ? fixedSeed : newSeed();
}

/** Whether a stack topped by this block runs when Play is pressed. */
export function startsOnPlay(definition: BlockDefinition | undefined): boolean {
  return definition?.shape === 'start' && definition.trigger === 'play';
}

function hasPlayStack(parts: RunParts, project: Project): boolean {
  return project.stacks.some((stack) => {
    const top = project.blocks[stack.top];
    return top !== undefined && startsOnPlay(parts.findBlock(top.name));
  });
}

// A value block on its own has no slot to give its value to, so a tap on it is not a run.
function isLooseValue(parts: RunParts, top: BlockId): boolean {
  const block = parts.readProject().blocks[top];
  const shape = block === undefined ? undefined : parts.findBlock(block.name)?.shape;
  return shape === 'value' || shape === 'yes-no';
}

function hasKeyReadingBlock(parts: RunParts): boolean {
  const blocks = Object.values(parts.readProject().blocks);
  return blocks.some((block) => parts.findBlock(block.name)?.readsKeys === true);
}

// The buttons never guess: the status is read again whenever the Engine says it changed.
function followStatus(parts: RunParts, onChange: () => void): void {
  for (const name of RUN_MESSAGES) parts.messages.on(name, onChange);
}

// The old project's run must not sound or draw on the new one, so opening acts as Stop.
function stopWhenAnotherProjectOpens(parts: RunParts): void {
  parts.messages.on('program.opened', () => {
    parts.engine.stop();
  });
}

// An export's render and offline sound share the plugins with live play, so no run may start meanwhile.
function guardDuringExports(engine: RunEngine) {
  let exportsWorking = 0;
  return {
    isFree: () => exportsWorking === 0,
    whileExporting: async <Result>(work: () => Promise<Result>): Promise<Result> => {
      engine.stop();
      exportsWorking += 1;
      try {
        return await work();
      } finally {
        exportsWorking -= 1;
      }
    },
  };
}

// While an export runs, Play does nothing but says it played, so a tool shows no "nothing plays" words.
// A tool's own project comes as a throwaway program, so its stacks are the ones checked.
type PlayOptions = PlayProjectOptions & { program?: ProgramApi };

async function playIfAnyStarts(
  parts: RunParts,
  exports: Pick<ReturnType<typeof guardDuringExports>, 'isFree'>,
  startWithSeed: () => number,
  options: PlayOptions = {},
): Promise<boolean> {
  if (!exports.isFree()) return true;
  if (!hasPlayStack(parts, options.program?.read() ?? parts.readProject())) return false;
  await parts.engine.play(startWithSeed(), options);
  return true;
}

// The project's own Play, and who hears that it started.
function makeProjectPlay(
  parts: RunParts,
  playProject: () => Promise<boolean>,
): Pick<RunSource, 'play' | 'listenForPlay'> {
  const listeners = makeListeners();
  let isStarting = false;
  // Told as the run starts, not once `play` is done: a short program has finished by then.
  parts.messages.on('run.started', () => {
    if (isStarting) listeners.tell();
  });
  return {
    async play() {
      isStarting = true;
      try {
        return await playProject();
      } finally {
        isStarting = false;
      }
    },
    listenForPlay: listeners.subscribe,
  };
}

function followFailedBlocks(parts: RunParts): RunSource['listenForFailedBlocks'] {
  const listeners = makeListeners<BlockId>();
  parts.messages.on('run.blockFailed', ({ data }) => {
    if (isPlainObject(data) && typeof data.block === 'string') listeners.tell(data.block);
  });
  return listeners.subscribe;
}

// Runs `play`, and says that the block is being found when that takes long.
async function showFinding(
  show: (isFinding: boolean) => void,
  play: () => Promise<PlayFromAnswer>,
): Promise<PlayFromAnswer> {
  const timer = setTimeout(() => {
    show(true);
  }, FINDING_SHOWS_MILLISECONDS);
  try {
    return await play();
  } finally {
    clearTimeout(timer);
    show(false);
  }
}

// Says that a run is starting, from the press on. The newest start wins, as in the Engine, and Stop ends it at once.
function followStarts(engine: RunEngine, show: (isStarting: boolean) => void): RunEngine {
  let newestStart = 0;
  async function start<Result>(begin: () => Promise<Result>): Promise<Result> {
    newestStart += 1;
    const thisStart = newestStart;
    show(true);
    try {
      return await begin();
    } finally {
      if (thisStart === newestStart) show(false);
    }
  }
  function stop(): void {
    newestStart += 1;
    engine.stop();
    show(false);
  }
  return {
    ...engine,
    stop,
    play: (seed, options) => start(() => engine.play(seed, options)),
    playFrom: (from) => start(() => engine.playFrom(from)),
    step: (seed) => start(() => engine.step(seed)),
    clickStack: (top, seed) => start(() => engine.clickStack(top, seed)),
  };
}

/** Joins the Engine and its run messages into the one run source the window's parts share. */
export function connectRun(given: RunParts): RunSource {
  let view: RunView = { status: given.engine.status(), isStarting: false };
  const listeners = makeListeners();
  function update(next: RunView): void {
    view = next;
    listeners.tell();
  }
  const engine = followStarts(given.engine, (isStarting) => {
    // A plugin rebuild stops the run too, and the window must not draw in the middle of one for nothing.
    if (isStarting !== view.isStarting) update({ ...view, isStarting });
  });
  const parts = { ...given, engine };
  const exports = guardDuringExports(engine);
  followStatus(parts, () => {
    update({ ...view, status: engine.status(), loopedBlock: engine.loopedBlock() });
  });
  stopWhenAnotherProjectOpens(parts);
  function showIsFinding(isFinding: boolean): void {
    update({ ...view, isFinding });
  }
  function startWithSeed(): number {
    const seed = chooseSeed(parts.readProject());
    update({ ...view, seed });
    return seed;
  }
  // The Engine uses the seed only when the call starts a run.
  function seedForJoining(): number {
    return view.status === 'stopped' ? startWithSeed() : (view.seed ?? 0);
  }
  return {
    read: () => view,
    subscribe: listeners.subscribe,
    ...makeProjectPlay(parts, () => playIfAnyStarts(parts, exports, startWithSeed)),
    listenForFailedBlocks: followFailedBlocks(parts),
    playFrom: (block, isLooping) =>
      exports.isFree()
        ? showFinding(showIsFinding, () =>
            parts.engine.playFrom({ block, seed: startWithSeed(), isLooping }),
          )
        : Promise.resolve('cancelled'),
    stop: engine.stop,
    hasPlayStack: () => hasPlayStack(parts, parts.readProject()),
    playProgram: (program, options = {}) =>
      playIfAnyStarts(parts, exports, startWithSeed, { ...options, program }),
    async step() {
      if (exports.isFree()) await parts.engine.step(seedForJoining());
    },
    async runStack(top) {
      if (!exports.isFree() || isLooseValue(parts, top)) return;
      await parts.engine.clickStack(top, seedForJoining());
    },
    whileExporting: exports.whileExporting,
    isReadingKeys: () => view.status === 'running' && hasKeyReadingBlock(parts),
  };
}
