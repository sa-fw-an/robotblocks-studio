import { makePeopleStore, makeServerConnector } from '@rbs/app';
import { createEngine } from '@rbs/engine';
import type { Engine, RunParts, WakeUpTimer } from '@rbs/engine';
import { startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry, Kernel } from '@rbs/kernel';
import type {
  Clock,
  PlainObject,
  PlainValue,
  PlayProjectOptions,
  ProgramApi,
  Project,
  ServerApi,
} from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '@rbs/program';
import type { Program, ProgramSetup } from '@rbs/program';
import studioPackage from '../package.json' with { type: 'json' };
import { readJoinedSetting } from './joined-settings';
import { makeProgramSetup, makeRunParts } from './kernel-parts';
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

const refuse = (why: string) => (): never => {
  throw new Error(why);
};

type ToolWindows = Pick<BaseSetup, 'openTool' | 'showBlock' | 'showPalette' | 'openSettings'>;

/** For pages and tests with no tool windows: each way a plugin reaches the window says this page has none. */
export const NO_TOOL_WINDOWS: ToolWindows = {
  openTool: refuse('This page has no tool windows'),
  showBlock: refuse('This page has no block editor to show a block in'),
  showPalette: refuse('This page has no palettes to show'),
  openSettings: refuse('This page has no Settings'),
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
  // How the App's window opens tool windows and Settings, and shows a block or palette, which plugins reach with `api.tools`.
  openTool: BaseParts['tools']['open'];
  showBlock: BaseParts['tools']['showBlock'];
  showPalette: BaseParts['tools']['showPalette'];
  openSettings: BaseParts['tools']['openSettings'];
  // Where the pictures and sounds users add are kept.
  assets: BaseParts['assets'];
  reportError: (error: Error) => void;
  // The connection to the server. Only the studio page keeps one; on other pages, like the player, it is off.
  serverConnection?: Pick<ServerApi, 'connection' | 'watchConnection'>;
  // Where others are in the workspace. Only the studio page has one to draw them in.
  people?: Pick<BaseParts['sharing'], 'watchPlace' | 'showPeople'>;
};

/** The App's run controls a plugin reaches through `api.tools`. A tool's own project comes as a throwaway program. */
type Runner = Pick<BaseParts['tools'], 'play' | 'stop' | 'step' | 'resume'> & {
  playProgram(program: ProgramApi, options?: PlayProjectOptions): Promise<boolean>;
};

/** The parts of browser storage that plugins reach through `api.files`. */
type StorageParts = Pick<BaseParts['files'], 'saveFile' | 'readFile' | 'openAsNew' | 'replaceOpen'>;
type WindowParts = Pick<BaseParts['files'], 'openProject' | 'blocksPicture'> &
  Pick<BaseParts, 'actions'>;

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
  /** The App hands over its run controls, once they exist, so a tool's Play, Stop and Step work as its own buttons do. */
  setRunner(runner: Runner): void;
  /** The App hands over its storage, once it has started. */
  setStorage(storage: StorageParts): void;
  /** The App hands over how its window opens save files and draws blocks, once the window exists. */
  setWindowParts(parts: WindowParts): void;
  /** Stops the run and every plugin, then loads a new set. The project and undo history stay. Use the new base from then on. */
  rebuild(choice: PluginChoice): Promise<Base>;
};

// The parts that change in a rebuild, and the ones that exist only once start is done.
type LateParts = {
  presetSettings: Readonly<Record<string, PlainObject>>;
  program?: Program;
  programSetup?: ProgramSetup;
  engine?: Engine;
  // The newest engine's time. It stays through a rebuild, since the old stage still paints until the new one shows.
  time?: Engine['time'];
  providedClock?: Clock;
  findText?: (fullKey: string) => string;
  runner?: Runner;
  storage?: StorageParts;
  window?: WindowParts;
  // Plugins that asked to open a project before the window first drew, waiting for its opener.
  openerWaits: (() => void)[];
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

// A tool's Play, Stop and Step go to the App's run controls; its own project goes in as a throwaway copy.
function makeForwardingTools(late: LateParts, setup: BaseSetup): BaseParts['tools'] {
  return {
    open: setup.openTool,
    showBlock: setup.showBlock,
    showPalette: setup.showPalette,
    openSettings: setup.openSettings,
    play: () => joined(late.runner).play(),
    playProject: (project, options) =>
      joined(late.runner).playProgram(makeThrowawayProgram(late, project), options),
    stop: () => {
      joined(late.runner).stop();
    },
    step: () => joined(late.runner).step(),
    resume: () => {
      joined(late.runner).resume();
    },
    canUndo: () => joined(late.program).canUndo(),
    undo: () => {
      const program = joined(late.program);
      const canUndo = program.canUndo();
      program.undo();
      return canUndo;
    },
  };
}

function makeForwardingActions(late: LateParts): BaseParts['actions'] {
  return {
    list: () => joined(late.window).actions.list(),
    run: (name) => joined(late.window).actions.run(name),
    rename: (title) => joined(late.window).actions.rename(title),
    listOffPlugins: () => joined(late.window).actions.listOffPlugins(),
    turnOnPlugins: (names) => {
      joined(late.window).actions.turnOnPlugins(names);
    },
    playFrom: (block, options) => joined(late.window).actions.playFrom(block, options),
  };
}

type ProjectToOpen = Parameters<BaseParts['files']['openProject']>[0];

// A plugin may open a project from its start, as a link to a project does, before the window first
// draws: the call waits for the window's opener.
async function openOnceDrawn(late: LateParts, file: ProjectToOpen): Promise<boolean> {
  if (late.window === undefined) {
    await new Promise<void>((resolve) => late.openerWaits.push(resolve));
  }
  return joined(late.window).openProject(file);
}

// Plugins start before the Program and Engine exist, so the Kernel gets parts that pass calls on later.
function makeForwardingParts(late: LateParts, setup: BaseSetup): BaseParts {
  const people = setup.people ?? makePeopleStore();
  return {
    // Until the App hands over its words, a key stands in for its words, as when a word is missing.
    findText: (fullKey) => late.findText?.(fullKey) ?? fullKey,
    announce: setup.announce,
    notify: setup.notify,
    assets: setup.assets,
    tools: makeForwardingTools(late, setup),
    actions: makeForwardingActions(late),
    files: {
      saveFile: () => joined(late.storage).saveFile(),
      readFile: (bytes) => joined(late.storage).readFile(bytes),
      openProject: (file) => openOnceDrawn(late, file),
      openAsNew: (projectText) => joined(late.storage).openAsNew(projectText),
      replaceOpen: (projectText) => joined(late.storage).replaceOpen(projectText),
      blocksPicture: (project) => joined(late.window).blocksPicture(project),
    },
    readSetting: (fullName, setting) =>
      readJoinedSetting(fullName, setting, {
        userValues: setup.readUserValues(),
        presetSettings: late.presetSettings,
        project: joined(late.program).read(),
      }),
    changeUserSetting: setup.changeUserSetting,
    server: {
      address: chooseServerAddress,
      // A connector never given an address stays off.
      ...(setup.serverConnection ?? makeServerConnector()),
    },
    program: makeForwardingProgram(late),
    sharing: {
      start: (options) => joined(late.program).share(options),
      watchPlace: people.watchPlace,
      showPeople: people.showPeople,
    },
    engine: makeForwardingEngine(late),
    time: makeForwardingTime(late),
  };
}

function makeForwardingTime(late: LateParts): BaseParts['time'] {
  return {
    now: () => joined(late.time).now(),
    toClockTime: (runTime) => joined(late.time).toClockTime(runTime),
    runTimeNow: () => joined(late.time).runTimeNow(),
    startedAt: () => joined(late.time).startedAt(),
    isSkipped: (runTime) => joined(late.time).isSkipped(runTime),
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

// Every page opens a project before it saves or runs one, so this one is never saved.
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

type HandOvers = Pick<Base, 'setWords' | 'setRunner' | 'setStorage' | 'setWindowParts'>;

// What the App hands over once it exists. It is kept in `late`, so it stays across rebuilds.
function makeHandOvers(late: LateParts): HandOvers {
  return {
    setWords: (findText) => {
      late.findText = findText;
    },
    setRunner: (runner) => {
      late.runner = runner;
    },
    setStorage: (storage) => {
      late.storage = storage;
    },
    setWindowParts: (parts) => {
      late.window = parts;
      for (const resume of late.openerWaits.splice(0)) resume();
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
    copyProgram: () => makeThrowawayProgram(late, program.read()),
  });
  Object.assign(late, { engine, time: engine.time });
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
  // Through the App's Stop once there is one, so its button knows that a run still starting is cancelled too.
  (late.runner ?? late.engine)?.stop();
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
  const late: LateParts = { presetSettings: setup.presetSettings, openerWaits: [] };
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
