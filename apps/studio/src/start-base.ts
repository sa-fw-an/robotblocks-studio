import { createEngine } from '@rbs/engine';
import type { Engine, RunParts, WakeUpTimer } from '@rbs/engine';
import { startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry, Kernel } from '@rbs/kernel';
import type { Clock, PlainObject, PlainValue, Project } from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '@rbs/program';
import type { Program, ProgramSetup } from '@rbs/program';
import studioPackage from '../package.json' with { type: 'json' };
import { readJoinedSetting } from './joined-settings';
import { chooseServerAddress } from './server-address';

/** The app's own version, written into every project it saves and shown in Help ▸ About. */
export const APP_VERSION = studioPackage.version;

/** Which plugins to switch on, and the preset's starting settings. The Kernel adds their needs. */
type PluginChoice = {
  chosen: readonly string[];
  presetSettings: Readonly<Record<string, PlainObject>>;
};

/** For pages and tests with no browser storage: storing a file refuses, and nothing is ever found. */
export const NO_ASSETS: BaseParts['assets'] = {
  store: () => Promise.reject(new Error('This page keeps no pictures or sounds')),
  read: () => Promise.resolve(undefined),
};

/** For pages and tests that keep no user settings: nothing is stored, and a change is not kept. */
export const NO_USER_SETTINGS: Pick<BaseSetup, 'readUserValues' | 'changeUserSetting'> = {
  readUserValues: () => ({}),
  changeUserSetting: () => undefined,
};

/** What the entry needs to start the base: which plugins, the user's settings, and the clock and timer for live runs. */
type BaseSetup = PluginChoice & {
  catalog: readonly CatalogEntry[];
  readUserValues: () => Readonly<Record<string, PlainValue>>;
  changeUserSetting: BaseParts['changeUserSetting'];
  clock: Clock;
  timer: WakeUpTimer;
  // The app's one screen-reader announcer, which plugins speak through.
  announce: BaseParts['announce'];
  // The window's notifications, which plugins send with `api.notify`.
  notify: BaseParts['notify'];
  // Where the pictures and sounds users add are kept.
  assets: BaseParts['assets'];
  reportError: (error: Error) => void;
};

/** The parts of browser storage that plugins reach through `api.files`. */
type StorageParts = Pick<BaseParts['files'], 'saveFile' | 'readFile'>;

/** Every layer of the base, wired together. Copy and paste use the Program's setup too. */
export type Base = {
  kernel: Kernel;
  program: Program;
  programSetup: ProgramSetup;
  engine: Engine;
  runParts: RunParts;
  /** The added pictures and sounds kept for this page, as plugins read them, so the HTML export can put them in. */
  assets: BaseParts['assets'];
  /** The App hands over its words for the chosen language, and again whenever the language changes. */
  setWords(findText: (fullKey: string) => string): void;
  /** The App hands over how it opens tool windows, once its window exists. */
  setToolOpener(openTool: BaseParts['tools']['open']): void;
  /** The App hands over how it shows a block in the editor, once its window exists. */
  setBlockShower(showBlock: BaseParts['tools']['showBlock']): void;
  /** The App hands over how its Play button starts a run, once its run controls exist. */
  setPlayer(play: BaseParts['tools']['play']): void;
  /** The App hands over its storage, once it has started. */
  setStorage(storage: StorageParts): void;
  /** The App hands over how its window opens save files, once the window exists. */
  setProjectOpener(openProject: BaseParts['files']['openProject']): void;
  /** Stops the run and every plugin, then loads a new set. The project and undo history stay. Use the new base from then on. */
  rebuild(choice: PluginChoice): Promise<Base>;
};

// The parts that change in a rebuild, and the ones that exist only once start is done.
type LateParts = {
  presetSettings: Readonly<Record<string, PlainObject>>;
  program?: Program;
  programSetup?: ProgramSetup;
  engine?: Engine;
  providedClock?: Clock;
  findText?: (fullKey: string) => string;
  openTool?: BaseParts['tools']['open'];
  showBlock?: BaseParts['tools']['showBlock'];
  play?: BaseParts['tools']['play'];
  storage?: StorageParts;
  openProject?: BaseParts['files']['openProject'];
};

function joined<Part>(part: Part | undefined): Part {
  if (part === undefined) throw new Error('The base is still starting: wait until start is done');
  return part;
}

// A render gets its own copy of the project, which tells no one about its edits.
function makeThrowawayProgram(late: LateParts, project: Project): Program {
  const setup = { ...joined(late.programSetup), send: () => undefined };
  return createProgram(setup, structuredClone(project));
}

function makeForwardingProgram(late: LateParts): BaseParts['program'] {
  return {
    read: () => joined(late.program).read(),
    apply: (step) => {
      joined(late.program).apply(step);
    },
    findSlotValues: (slotType) => joined(late.program).findSlotValues(slotType),
  };
}

function makeForwardingEngine(late: LateParts): BaseParts['engine'] {
  return {
    trigger: (name, data, options) => {
      joined(late.engine).trigger(name, data, options);
    },
    holdRunUntil: (ready) => joined(late.engine).holdRunUntil(ready),
    renderHeadless: (project, options) =>
      joined(late.engine).render(makeThrowawayProgram(late, project), options),
    isRendering: () => late.engine?.isRendering() ?? false,
    status: () => late.engine?.status() ?? 'stopped',
    listThreads: () => late.engine?.listThreads() ?? [],
    record: (name, runTime, data) => {
      joined(late.engine).record({ name, runTime, data });
    },
  };
}

// Plugins start before the Program and Engine exist, so the Kernel gets parts that pass calls on later.
function makeForwardingParts(late: LateParts, setup: BaseSetup): BaseParts {
  return {
    // Until the App hands over its words, a key stands in for its words, as when a word is missing.
    findText: (fullKey) => late.findText?.(fullKey) ?? fullKey,
    announce: setup.announce,
    notify: setup.notify,
    assets: setup.assets,
    tools: {
      open: (fullName, options) => {
        joined(late.openTool)(fullName, options);
      },
      showBlock: (id) => {
        joined(late.showBlock)(id);
      },
      play: () => joined(late.play)(),
    },
    files: {
      saveFile: () => joined(late.storage).saveFile(),
      readFile: (bytes) => joined(late.storage).readFile(bytes),
      openProject: (file) => joined(late.openProject)(file),
    },
    readSetting: (fullName, setting) =>
      readJoinedSetting(fullName, setting, {
        userValues: setup.readUserValues(),
        presetSettings: late.presetSettings,
        project: joined(late.program).read(),
      }),
    changeUserSetting: setup.changeUserSetting,
    server: {
      address: () =>
        chooseServerAddress(
          setup.readUserValues()['app.serverAddress'],
          import.meta.env.VITE_RBS_SERVER,
        ),
    },
    program: makeForwardingProgram(late),
    engine: makeForwardingEngine(late),
    time: makeForwardingTime(late),
  };
}

function makeForwardingTime(late: LateParts): BaseParts['time'] {
  return {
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
  };
}

function makeProgramSetup(kernel: Kernel): ProgramSetup {
  return {
    plugins: kernel.plugins.map(({ info, contents }) => ({
      name: info.name,
      version: info.version,
      upgrades: contents.upgrades ?? [],
      adjustIncoming: contents.adjustIncoming,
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

type Layers = {
  kernel: Kernel;
  program: Program;
  programSetup: ProgramSetup;
  late: LateParts;
  setup: BaseSetup;
};

type HandOvers = Pick<
  Base,
  'setWords' | 'setToolOpener' | 'setBlockShower' | 'setPlayer' | 'setStorage' | 'setProjectOpener'
>;

// What the App hands over once it exists. It is kept in `late`, so it stays across rebuilds.
function makeHandOvers(late: LateParts): HandOvers {
  return {
    setWords: (findText) => {
      late.findText = findText;
    },
    setToolOpener: (openTool) => {
      late.openTool = openTool;
    },
    setBlockShower: (showBlock) => {
      late.showBlock = showBlock;
    },
    setPlayer: (play) => {
      late.play = play;
    },
    setStorage: (storage) => {
      late.storage = storage;
    },
    setProjectOpener: (openProject) => {
      late.openProject = openProject;
    },
  };
}

// The Engine is made for one plugin set, so a rebuild makes a new one.
function joinEngine(layers: Layers): Base {
  const { kernel, program, late, setup } = layers;
  const runParts = makeRunParts(kernel, program);
  const engine = createEngine({
    ...runParts,
    sendMessage: ({ name, data, runTime }) => {
      kernel.messages.sendFromRun({ name, data, runTime });
    },
    clock: setup.clock,
    timer: setup.timer,
  });
  late.engine = engine;
  if (late.providedClock !== undefined) engine.time.provideClock(late.providedClock);
  return {
    kernel,
    program,
    programSetup: layers.programSetup,
    engine,
    runParts,
    assets: setup.assets,
    ...makeHandOvers(late),
    rebuild: (choice) => rebuildLayers(layers, choice),
  };
}

// A rebuild: stop every plugin, load the new set, then redraw the same project. The App finishes any edit in progress first.
async function rebuildLayers(layers: Layers, choice: PluginChoice): Promise<Base> {
  const { late } = layers;
  late.engine?.stop();
  late.engine = undefined;
  // The new set's sound plugin, if any, hands over its clock again in start.
  late.providedClock = undefined;
  late.presetSettings = choice.presetSettings;
  const kernel = await layers.kernel.rebuild(choice.chosen);
  const programSetup = makeProgramSetup(kernel);
  late.programSetup = programSetup;
  layers.program.changeSetup(programSetup);
  return joinEngine({ ...layers, kernel, programSetup });
}

/** Starts the Kernel with the chosen plugins, then makes the Program and the Engine. */
export async function startBase(setup: BaseSetup): Promise<Base> {
  const late: LateParts = { presetSettings: setup.presetSettings };
  const kernel = await startPlugins({
    catalog: setup.catalog,
    chosen: setup.chosen,
    base: makeForwardingParts(late, setup),
    reportError: setup.reportError,
  });
  const programSetup = makeProgramSetup(kernel);
  late.programSetup = programSetup;
  const program = createProgram(programSetup, makeFirstProject());
  late.program = program;
  // The Engine ends threads whose block an edit step took away. The listener stays across rebuilds.
  kernel.messages.on('program.changed', () => {
    late.engine?.checkRunningBlocks();
  });
  // A run's edits share one undo step until it stops or finishes.
  for (const ended of ['run.stopped', 'run.finished']) {
    kernel.messages.on(ended, () => {
      program.closeRunGroup();
    });
  }
  return joinEngine({ kernel, program, programSetup, late, setup });
}
