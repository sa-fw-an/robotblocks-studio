import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import { loadMemory, storeMemory } from './memory-storage';
import { openDraftStorage } from './offline-drafts';
import type { DraftStorage } from './offline-drafts';
import { followPlanetAddress, goToBlocks, takeHomesEntry } from './planet-address';
import { afterReplace, afterRestore } from './planet-memory';
import type { PlanetMemory } from './planet-memory';
import { makeSharedBlocks } from './shared-blocks';
import type { SharedBlocks } from './shared-blocks';

/** What Planet shows now: nothing, the globe's menu, or the Planet page at one of its screens. */
export type Shown = 'nothing' | 'menu' | 'explore' | 'mine';

/** Planet's state, shared by the globe's button, its views, the tool and the offline sync. */
export type PlanetState = {
  readShown: () => Shown;
  /** The project of mine picked in My projects, by its repo's name, whose Time travel shows. */
  readPicked: () => string | null;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  show: (shown: Shown) => void;
  /** Opens My projects with one project picked, to see its Time travel. */
  showTimeTravel: (repoName: string) => void;
  /** What this browser keeps: read from local storage the first time it is needed. */
  readMemory: () => PlanetMemory;
  remember: (change: (memory: PlanetMemory) => PlanetMemory) => void;
  /** Notes the project as it is now, just saved as a version or gone back to one. */
  markSaved: (project: Project) => void;
  /** True when the project changed since it was last saved as a version here, or that is not known. */
  hasUnsavedChanges: (project: Project) => boolean;
  /** Pictures already made or fetched, by a name like a repo's or a version's, so each is made once. */
  pictures: Map<string, Promise<string | null>>;
  /** The projects read to draw their blocks. */
  sharedBlocks: SharedBlocks;
  /** The drafts kept offline, opened the first time they are needed. */
  openDrafts: () => Promise<DraftStorage>;
};

// A piece's view and a tool get only the plugin's `api`, so each start's state is found by it.
const states = new WeakMap<PluginApi, PlanetState>();

// A like counts once for each browser, so the browser gets an anonymous id the first time.
function withUserId(memory: PlanetMemory): PlanetMemory {
  if (memory.userId !== '') return memory;
  const made = { ...memory, userId: crypto.randomUUID() };
  storeMemory(made);
  return made;
}

// Who to tell after a change: each view of Planet listens while it shows.
function makeListeners() {
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const tell = () => {
    for (const listener of listeners) listener();
  };
  return { subscribe, tell };
}

// The drafts' database opens the first time it is needed, and once.
function makeDraftOpener(): () => Promise<DraftStorage> {
  let drafts: Promise<DraftStorage> | undefined;
  return () => {
    drafts ??= openDraftStorage();
    return drafts;
  };
}

function makePlanetState(): PlanetState {
  let shown: Shown = 'nothing';
  let picked: string | null = null;
  let memory: PlanetMemory | undefined;
  // Every edit step makes a new project object, so the same object means nothing changed.
  let savedProject: Project | undefined;
  const listeners = makeListeners();
  const readMemory = () => {
    memory ??= withUserId(loadMemory());
    return memory;
  };
  const show = (next: Shown) => {
    shown = next;
    listeners.tell();
  };
  return {
    readShown: () => shown,
    readPicked: () => picked,
    subscribe: listeners.subscribe,
    show,
    showTimeTravel(repoName) {
      picked = repoName;
      show('mine');
    },
    readMemory,
    remember(change) {
      memory = change(readMemory());
      storeMemory(memory);
      listeners.tell();
    },
    markSaved(project) {
      savedProject = project;
    },
    hasUnsavedChanges: (project) => project !== savedProject,
    pictures: new Map(),
    sharedBlocks: makeSharedBlocks(),
    openDrafts: makeDraftOpener(),
  };
}

// Each start stops following the page's address when it ends.
const addressStops = new WeakMap<PluginApi, () => void>();

// Replace keeps the open project's id, so without this a moment of the new project would go to the old one's repo.
function untrackWhenReplaced(api: PluginApi, planet: PlanetState): void {
  api.messages.on('app.projectReplaced', ({ data }) => {
    const id = isPlainObject(data) ? data.id : undefined;
    if (typeof id === 'string') planet.remember((memory) => afterReplace(memory, id));
  });
  api.messages.on('save-points.restored', ({ data }) => {
    if (!isPlainObject(data)) return;
    const { projectId, made } = data;
    if (typeof projectId !== 'string' || typeof made !== 'string') return;
    planet.remember((memory) => afterRestore(memory, projectId, made));
  });
}

/** Makes Planet's state as the plugin starts, in step with the page's address. */
export function startPlanetState(api: PluginApi): void {
  const planet = makePlanetState();
  states.set(api, planet);
  addressStops.set(api, followPlanetAddress(planet));
  untrackWhenReplaced(api, planet);
}

/** Stops following the page's address as the plugin stops. */
export function stopPlanetState(api: PluginApi): void {
  addressStops.get(api)?.();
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

/** Opens Settings, where the server address is. Settings opens under the Planet page and over the blocks, so those show first. */
export function openServerSettings(api: PluginApi): void {
  goToBlocks(findPlanet(api));
  api.tools.openSettings();
}

/** The Home tile's press: opens Planet at Explore. */
export function openExplore(api: PluginApi): void {
  takeHomesEntry();
  findPlanet(api).show('explore');
}
