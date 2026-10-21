import type { Engine, RunStatus } from '@rbs/engine';
import type { Kernel } from '@rbs/kernel';
import type { BlockDefinition, Project } from '@rbs/plugin-api';

/** The parts of the Engine the run controls use (06 §11). */
export type RunEngine = Pick<
  Engine,
  'play' | 'stop' | 'pause' | 'resume' | 'step' | 'setSlow' | 'status'
>;

/** What the run controls show: the run's status, and the seed of the last run (06 §10). */
type RunView = { status: RunStatus; seed?: number };

/** Run state for the window, read from the Engine's messages, plus Play and Step with a seed the App picks. */
export type RunSource = {
  read: () => RunView;
  subscribe: (listener: () => void) => () => void;
  /** Plays with a new seed, or the project's fixed `app.seed`. Gives false, and plays nothing, if no stack starts on Play (09 §5). */
  play: () => Promise<boolean>;
  /** Step starts a run when stopped, so it picks a seed as Play does (06 §11). */
  step: () => Promise<void>;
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

/** Joins the Engine and its run messages into the one run source the window's parts share. */
export function connectRun(parts: RunParts): RunSource {
  let view: RunView = { status: parts.engine.status() };
  const listeners = new Set<() => void>();
  function update(next: RunView): void {
    view = next;
    for (const listener of listeners) listener();
  }
  // The buttons never guess: the status is read again whenever the Engine says it changed (09 §5).
  for (const name of RUN_MESSAGES) {
    parts.messages.on(name, () => {
      update({ ...view, status: parts.engine.status() });
    });
  }
  function startWithSeed(): number {
    const seed = chooseSeed(parts.readProject());
    update({ ...view, seed });
    return seed;
  }
  return {
    read: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async play() {
      if (!hasPlayStack(parts)) return false;
      await parts.engine.play(startWithSeed());
      return true;
    },
    async step() {
      // The Engine uses the seed only when Step starts a run (06 §11).
      const seed = view.status === 'stopped' ? startWithSeed() : (view.seed ?? 0);
      await parts.engine.step(seed);
    },
  };
}
