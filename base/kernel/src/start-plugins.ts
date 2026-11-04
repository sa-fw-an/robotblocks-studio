import type {
  PlainValue,
  PluginApi,
  PluginContents,
  PluginInfo,
  SentMessage,
} from '@rbs/plugin-api';
import { findNeedThatIsOff, planLoad } from './load-order';
import type { TurnedOff } from './load-order';
import { makePluginApi } from './make-api';
import type { BaseParts, LoadedPlugin } from './make-api';
import { makeMessageBus } from './message-bus';
import type { MessageBus } from './message-bus';
import {
  checkBlockPalettes,
  checkTemplates,
  makeEmptyRegistry,
  register,
  removePlugin,
} from './registry';
import type { Registry } from './registry';

const START_TIME_LIMIT_SECONDS = 10; // 03 §8.3

/** One plugin the app could load: its `plugin.ts` info, and a function that downloads its `main.ts` (03 §4.2). */
export type CatalogEntry = { info: PluginInfo; load: () => Promise<PluginContents> };

/** What the entry hands the Kernel to load a set of plugins. */
export type KernelInputs = {
  catalog: readonly CatalogEntry[];
  // The plugins to switch on. Their needs are added by the Kernel (03 §8.1).
  chosen: readonly string[];
  base: BaseParts;
  // Gets errors the Kernel skips past: a listener or a `stop` that threw, a message loop (03 §7, §8.3).
  reportError: (error: Error) => void;
};

/** A plugin that is on: its `plugin.ts` info and its `main.ts` contents. */
export type PluginOn = { info: PluginInfo; contents: PluginContents };

/** The loaded plugins: what they added, which ones are off and why, and how to stop them all. */
export type Kernel = {
  registry: Registry;
  // In load order. The entry hands them to the Program and the Engine (02 §1).
  plugins: readonly PluginOn[];
  turnedOff: TurnedOff[];
  /** Gives the `api` object of a plugin that is on, for its run hooks. */
  apiFor(plugin: string): PluginApi;
  /** Sending and listening to messages for the base, which may listen to any topic. */
  messages: {
    send(name: string, data: PlainValue): void;
    on(name: string, hear: (message: SentMessage) => void): void;
    /** Sends a message from a run, with its run time. The Engine has checked who may send it (03 §7). */
    sendFromRun(message: SentMessage): void;
  };
  /** Stops every plugin, in reverse load order, and removes everything they added (03 §11.2). */
  stopPlugins(): void;
  /** Stops every plugin, then loads a new set. The base's listeners and the old registry stay. Use the new Kernel from then on (03 §11.2). */
  rebuild(chosen: readonly string[]): Promise<Kernel>;
};

type KernelState = {
  registry: Registry;
  bus: MessageBus;
  base: BaseParts;
  turnedOff: TurnedOff[];
  apis: Map<string, PluginApi>;
  reportError: (error: Error) => void;
};

function turnOff(state: KernelState, problem: TurnedOff): void {
  state.turnedOff.push(problem);
  removePlugin(state.registry, problem.plugin);
  state.bus.removeListeners(problem.plugin);
  state.apis.delete(problem.plugin);
}

function findOffNeed(state: KernelState, info: PluginInfo): string | undefined {
  return findNeedThatIsOff(info, new Set(state.turnedOff.map((problem) => problem.plugin)));
}

// `contents` is missing when the download failed, and `error` says why.
type Download = { info: PluginInfo; contents?: PluginContents; error?: unknown };

function findLoader(catalog: readonly CatalogEntry[], info: PluginInfo): CatalogEntry['load'] {
  const entry = catalog.find((candidate) => candidate.info === info);
  if (entry === undefined) throw new Error(`${info.name} is in the load order but not the catalog`);
  return entry.load;
}

async function downloadOne(catalog: readonly CatalogEntry[], info: PluginInfo): Promise<Download> {
  try {
    return { info, contents: await findLoader(catalog, info)() };
  } catch (error) {
    return { info, error };
  }
}

function registerOne(state: KernelState, loaded: LoadedPlugin[], plugin: LoadedPlugin): void {
  try {
    checkBlockPalettes(plugin.info, plugin.contents);
    checkTemplates(plugin.info, plugin.contents);
    register(state.registry, plugin.info.name, plugin.contents);
    loaded.push(plugin);
  } catch (error) {
    turnOff(state, { plugin: plugin.info.name, reason: 'crashed', error });
  }
}

function registerAll(state: KernelState, downloads: Download[]): LoadedPlugin[] {
  const loaded: LoadedPlugin[] = [];
  for (const { info, contents, error } of downloads) {
    const need = findOffNeed(state, info);
    if (need !== undefined) {
      turnOff(state, { plugin: info.name, reason: 'needOff', need });
    } else if (contents === undefined) {
      // A failed download counts as a crash in start (03 §8.2).
      turnOff(state, { plugin: info.name, reason: 'crashed', error });
    } else {
      registerOne(state, loaded, { info, contents, isStarting: false });
    }
  }
  return loaded;
}

async function startWithTimeLimit(plugin: LoadedPlugin, api: PluginApi): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeLimit = new Promise<never>((_resolve, reject) => {
    const tooSlow = new Error(
      `${plugin.info.name} took over ${START_TIME_LIMIT_SECONDS} s to start`,
    );
    timer = setTimeout(() => {
      reject(tooSlow);
    }, START_TIME_LIMIT_SECONDS * 1000);
  });
  plugin.isStarting = true;
  try {
    await Promise.race([plugin.contents.start?.(api), timeLimit]);
  } finally {
    plugin.isStarting = false;
    clearTimeout(timer);
  }
}

// One at a time, in load order: a plugin starts only after all its needs have started (03 §8.1).
async function startAll(state: KernelState, loaded: LoadedPlugin[]): Promise<LoadedPlugin[]> {
  const started: LoadedPlugin[] = [];
  for (const plugin of loaded) {
    const need = findOffNeed(state, plugin.info);
    if (need !== undefined) {
      turnOff(state, { plugin: plugin.info.name, reason: 'needOff', need });
      continue;
    }
    const api = makePluginApi(plugin, state);
    state.apis.set(plugin.info.name, api);
    try {
      await startWithTimeLimit(plugin, api);
      started.push(plugin);
    } catch (error) {
      turnOff(state, { plugin: plugin.info.name, reason: 'crashed', error });
    }
  }
  return started;
}

// Stops every plugin in reverse load order and gives back their names. Their registry entries stay, but their file openers go.
function stopEach(state: KernelState, started: LoadedPlugin[]): string[] {
  const stopped = started.splice(0).reverse();
  for (const plugin of stopped) {
    const name = plugin.info.name;
    try {
      plugin.contents.stop?.();
    } catch (error) {
      // It counts as stopped anyway, so the error is only reported (03 §8.3).
      state.reportError(new Error(`${name} failed to stop`, { cause: error }));
    }
    state.bus.removeListeners(name);
    state.apis.delete(name);
    state.registry.fileOpeners.delete(name);
  }
  return stopped.map((plugin) => plugin.info.name);
}

function makeKernel(inputs: KernelInputs, state: KernelState, started: LoadedPlugin[]): Kernel {
  return {
    registry: state.registry,
    plugins: started,
    turnedOff: state.turnedOff,
    apiFor(plugin) {
      const api = state.apis.get(plugin);
      if (api === undefined) throw new Error(`${plugin} is not on`);
      return api;
    },
    messages: {
      send: (name, data) => {
        state.bus.send({ name, data });
      },
      on: (name, hear) => {
        state.bus.on(name, hear);
      },
      sendFromRun: (message) => {
        state.bus.send(message);
      },
    },
    stopPlugins: () => {
      for (const name of stopEach(state, started)) removePlugin(state.registry, name);
    },
    rebuild: (chosen) => {
      // The old registry stays whole: the window draws from it until the new set is in (03 §11.2).
      stopEach(state, started);
      // The same bus, so the base's listeners keep hearing messages after the rebuild.
      return loadPlugins({ ...inputs, chosen }, state.bus);
    },
  };
}

async function loadPlugins(inputs: KernelInputs, bus: MessageBus): Promise<Kernel> {
  const plan = planLoad(
    inputs.catalog.map((entry) => entry.info),
    inputs.chosen,
  );
  const state: KernelState = {
    registry: makeEmptyRegistry(),
    bus,
    base: inputs.base,
    turnedOff: plan.turnedOff,
    apis: new Map(),
    reportError: inputs.reportError,
  };
  // Every main.ts downloads at the same time (03 §8.1).
  const downloads = await Promise.all(plan.order.map((info) => downloadOne(inputs.catalog, info)));
  const started = await startAll(state, registerAll(state, downloads));
  state.bus.send({ name: 'plugins.ready', data: null });
  return makeKernel(inputs, state, started);
}

/** Loads the chosen plugins and their needs, in load order, and starts them (03 §8.1). */
export function startPlugins(inputs: KernelInputs): Promise<Kernel> {
  return loadPlugins(inputs, makeMessageBus(inputs.reportError));
}
