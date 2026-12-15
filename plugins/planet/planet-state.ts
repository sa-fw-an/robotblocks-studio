import type { PluginApi, Project } from '@rbs/plugin-api';
import { loadMemory, storeMemory } from './memory-storage';
import type { PlanetMemory } from './planet-memory';

/** What Planet shows now: nothing, the globe's menu, or the Planet page at one of its screens. */
export type Shown = 'nothing' | 'menu' | 'explore' | 'mine';

/** Planet's state, shared by the globe's button, its view and the tool. */
export type PlanetState = {
  readShown: () => Shown;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  show: (shown: Shown) => void;
  /** What this browser keeps: read from local storage the first time it is needed. */
  readMemory: () => PlanetMemory;
  remember: (change: (memory: PlanetMemory) => PlanetMemory) => void;
  /** Notes the project as it is now, just saved as a version or gone back to one. */
  markSaved: (project: Project) => void;
  /** True when the project changed since it was last saved as a version here, or that is not known. */
  hasUnsavedChanges: (project: Project) => boolean;
};

// A piece's view and a tool get only the plugin's `api`, so each start's state is found by it.
const states = new WeakMap<PluginApi, PlanetState>();

function makePlanetState(): PlanetState {
  let shown: Shown = 'nothing';
  let memory: PlanetMemory | undefined;
  // Every edit step makes a new project object, so the same object means nothing changed.
  let savedProject: Project | undefined;
  const listeners = new Set<() => void>();
  const tellListeners = () => {
    for (const listener of listeners) listener();
  };
  const readMemory = () => {
    memory ??= loadMemory();
    return memory;
  };
  return {
    readShown: () => shown,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    show(next) {
      shown = next;
      tellListeners();
    },
    readMemory,
    remember(change) {
      memory = change(readMemory());
      storeMemory(memory);
      tellListeners();
    },
    markSaved(project) {
      savedProject = project;
    },
    hasUnsavedChanges: (project) => project !== savedProject,
  };
}

/** Makes Planet's state as the plugin starts. */
export function startPlanetState(api: PluginApi): void {
  states.set(api, makePlanetState());
}

/** Planet's state for this start of the plugin. */
export function findPlanet(api: PluginApi): PlanetState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The planet plugin has not started');
  return state;
}

/** The globe button's press: opens its menu, or closes it when it is open. */
export function toggleMenu(api: PluginApi): void {
  const planet = findPlanet(api);
  planet.show(planet.readShown() === 'menu' ? 'nothing' : 'menu');
}
