import { settingValue, storedValue } from '@rbs/app';
import { createEngine } from '@rbs/engine';
import type { Engine, RunParts, WakeUpTimer } from '@rbs/engine';
import { startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry, Kernel } from '@rbs/kernel';
import type { Clock } from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '@rbs/program';
import type { Program, ProgramSetup } from '@rbs/program';

/** The app's own version, written into every project it saves (05 §3). */
export const APP_VERSION = '0.1.0';

/** What the entry needs to start the base: which plugins, and the clock and timer for live runs. */
type BaseSetup = {
  catalog: readonly CatalogEntry[];
  chosen: readonly string[];
  clock: Clock;
  timer: WakeUpTimer;
  reportError: (error: Error) => void;
};

/** Every layer of the base, wired together (02 §1). Copy and paste use the Program's setup too (05 §10). */
export type Base = {
  kernel: Kernel;
  program: Program;
  programSetup: ProgramSetup;
  engine: Engine;
  runParts: RunParts;
  /** The App hands over its words for the chosen language, and again whenever the language changes (09 §9.3). */
  setWords(findText: (fullKey: string) => string): void;
};

// The Program and the Engine, once they exist.
type LateParts = {
  program?: Program;
  engine?: Engine;
  providedClock?: Clock;
  findText?: (fullKey: string) => string;
};

function joined<Part>(part: Part | undefined): Part {
  if (part === undefined) throw new Error('The base is still starting: wait until start is done');
  return part;
}

// Plugins start before the Program and Engine exist, so the Kernel gets parts that pass calls on later.
function makeForwardingParts(late: LateParts): BaseParts {
  return {
    // Until the App hands over its words, a key stands in for its words, as when a word is missing (09 §9.2).
    findText: (fullKey) => late.findText?.(fullKey) ?? fullKey,
    // User and preset values are not joined yet, so a user setting reads its default (03 §12).
    readSetting: (fullName, setting) =>
      settingValue(setting, storedValue(fullName, setting, {}, joined(late.program).read())),
    program: {
      read: () => joined(late.program).read(),
      apply: (step) => {
        joined(late.program).apply(step);
      },
      findSlotValues: (slotType) => joined(late.program).findSlotValues(slotType),
    },
    engine: {
      trigger: (name, data, options) => {
        joined(late.engine).trigger(name, data, options);
      },
      holdRunUntil: (ready) => joined(late.engine).holdRunUntil(ready),
    },
    time: {
      now: () => joined(late.engine).time.now(),
      toClockTime: (runTime) => joined(late.engine).time.toClockTime(runTime),
      // The sound plugin hands over its clock in start, so it is kept until the Engine exists.
      provideClock: (clock) => {
        late.providedClock = clock;
        late.engine?.time.provideClock(clock);
      },
      bookVisual: (runTime, show) => {
        joined(late.engine).time.bookVisual(runTime, show);
      },
    },
  };
}

function makeProgramSetup(kernel: Kernel): ProgramSetup {
  return {
    plugins: kernel.plugins.map(({ info, contents }) => ({
      name: info.name,
      version: info.version,
      upgrades: contents.upgrades ?? [],
    })),
    findBlock: (fullName) => kernel.registry.blocks.get(fullName),
    send: (name, data) => {
      kernel.messages.send(name, data);
    },
  };
}

/** The parts a run needs from the Kernel and the Program, for live and headless runs. */
function makeRunParts(kernel: Kernel, program: Program): RunParts {
  return {
    plugins: kernel.plugins.map(({ info, contents }) => ({
      name: info.name,
      contents,
      optionalNeeds: info.optionalNeeds,
    })),
    readProject: () => program.read(),
    apiFor: (plugin) => kernel.apiFor(plugin),
  };
}

// Both callers open a project file before they run anything, so this one is never saved.
function makeFirstProject() {
  const now = new Date().toISOString();
  return makeEmptyProject({ id: 'new', title: '', now, appVersion: APP_VERSION });
}

/** Starts the Kernel with the chosen plugins, then makes the Program and the Engine (02 §1). */
export async function startBase(setup: BaseSetup): Promise<Base> {
  const late: LateParts = {};
  const kernel = await startPlugins({
    catalog: setup.catalog,
    chosen: setup.chosen,
    base: makeForwardingParts(late),
    reportError: setup.reportError,
  });
  const programSetup = makeProgramSetup(kernel);
  const program = createProgram(programSetup, makeFirstProject());
  const runParts = makeRunParts(kernel, program);
  const engine = createEngine({
    ...runParts,
    sendMessage: ({ name, data, runTime }) => {
      kernel.messages.sendFromRun({ name, data, runTime });
    },
    clock: setup.clock,
    timer: setup.timer,
  });
  late.program = program;
  late.engine = engine;
  if (late.providedClock !== undefined) engine.time.provideClock(late.providedClock);
  // The Engine ends threads whose block an edit step took away (06 §14).
  kernel.messages.on('program.changed', () => {
    engine.checkRunningBlocks();
  });
  const setWords = (findText: (fullKey: string) => string) => {
    late.findText = findText;
  };
  return { kernel, program, programSetup, engine, runParts, setWords };
}
