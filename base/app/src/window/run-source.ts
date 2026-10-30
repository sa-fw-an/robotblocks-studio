import type { Engine, RunStatus } from '@rbs/engine';
import type { Kernel } from '@rbs/kernel';
import type { BlockDefinition, BlockId, Project } from '@rbs/plugin-api';

/** The parts of the Engine the run controls use (06 §11). */
export type RunEngine = Pick<
  Engine,
  'play' | 'stop' | 'pause' | 'resume' | 'step' | 'setSlow' | 'status' | 'clickStack'
>;

/** What the run controls show: the run's status, and the seed of the last run (06 §10). */
type RunView = { status: RunStatus; seed?: number };

/** Run state for the window, read from the Engine's messages, plus Play and Step with a seed the App picks. */
export type RunSource = {
  read: () => RunView;
  subscribe: (listener: () => void) => () => void;
  /** Plays with a new seed, or the project's fixed `app.seed`. Gives false, and plays nothing, if no stack starts on Play (09 §5). Does nothing while an export works. */
  play: () => Promise<boolean>;
  /** Step starts a run when stopped, so it picks a seed as Play does (06 §11). */
  step: () => Promise<void>;
  /** Runs one stack, as a tap on it does. When stopped it starts a run, so it picks a seed as Play does (06 §3). */
  runStack: (top: BlockId) => Promise<void>;
  /** Stops the run, then keeps Play, Step and taps from starting one until `work` is done, as an export needs (07 §13.2). */
  whileExporting: <Result>(work: () => Promise<Result>) => Promise<Result>;
  /** Whether a run is going and the project holds a block that reads keys, so Space goes to the program (09 §7.1). */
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

// Page randomness is fine here: the seed only has to differ between runs (06 §10).
function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

function chooseSeed(project: Project): number {
  const fixedSeed = project.settings.app?.seed;
  return typeof fixedSeed === 'number' ? fixedSeed : newSeed();
}

function hasPlayStack(parts: RunParts): boolean {
  const project = parts.readProject();
  return project.stacks.some((stack) => {
    const top = project.blocks[stack.top];
    const definition = top === undefined ? undefined : parts.findBlock(top.name);
    return definition?.shape === 'start' && definition.trigger === 'play';
  });
}

function hasKeyReadingBlock(parts: RunParts): boolean {
  const blocks = Object.values(parts.readProject().blocks);
  return blocks.some((block) => parts.findBlock(block.name)?.readsKeys === true);
}

// The buttons never guess: the status is read again whenever the Engine says it changed (09 §5).
function followStatus(parts: RunParts, onChange: () => void): void {
  for (const name of RUN_MESSAGES) parts.messages.on(name, onChange);
}

// The old project's run must not sound or draw on the new one, so opening acts as Stop (09 §5).
function stopWhenAnotherProjectOpens(parts: RunParts): void {
  parts.messages.on('program.opened', () => {
    parts.engine.stop();
  });
}

// An export's render and offline sound share the plugins with live play, so no run may start meanwhile (07 §13.2).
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

function makeListeners() {
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tell: () => {
      for (const listener of listeners) listener();
    },
  };
}

/** Joins the Engine and its run messages into the one run source the window's parts share. */
export function connectRun(parts: RunParts): RunSource {
  let view: RunView = { status: parts.engine.status() };
  const listeners = makeListeners();
  const exports = guardDuringExports(parts.engine);
  function update(next: RunView): void {
    view = next;
    listeners.tell();
  }
  followStatus(parts, () => {
    update({ ...view, status: parts.engine.status() });
  });
  stopWhenAnotherProjectOpens(parts);
  function startWithSeed(): number {
    const seed = chooseSeed(parts.readProject());
    update({ ...view, seed });
    return seed;
  }
  // The Engine uses the seed only when the call starts a run (06 §3, §11).
  function seedForJoining(): number {
    return view.status === 'stopped' ? startWithSeed() : (view.seed ?? 0);
  }
  return {
    read: () => view,
    subscribe: listeners.subscribe,
    async play() {
      if (!exports.isFree()) return true;
      if (!hasPlayStack(parts)) return false;
      await parts.engine.play(startWithSeed());
      return true;
    },
    async step() {
      if (exports.isFree()) await parts.engine.step(seedForJoining());
    },
    async runStack(top) {
      if (exports.isFree()) await parts.engine.clickStack(top, seedForJoining());
    },
    whileExporting: exports.whileExporting,
    isReadingKeys: () => view.status === 'running' && hasKeyReadingBlock(parts),
  };
}
