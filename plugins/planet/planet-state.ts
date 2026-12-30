import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import { loadMemory, storeMemory, watchOtherTabs } from './memory-storage';
import { followUndo } from './follow-undo';
import { makeMomentPlaces } from './moment-places';
import type { MomentPlaces } from './moment-places';
import { openDraftStorage } from './offline-drafts';
import type { DraftStorage } from './offline-drafts';
import { followPlanetAddress, takeHomesEntry } from './planet-address';
import { afterReplace, afterRestore } from './planet-memory';
import type { PlanetMemory } from './planet-memory';
import type { Shown } from './shown-screens';
import { makeSharedBlocks } from './shared-blocks';
import type { SharedBlocks } from './shared-blocks';
import { makeVersionSaves } from './version-saves';
import type { VersionSaves } from './version-saves';

/** A task that waits for the person to sign in, or null when they only want to sign in. */
export type WaitingTask = (() => Promise<string | null>) | null;

/** How a moment looks: a picture of its stage, or null with nothing drawn on it, and its project. */
export type MomentLook = { stage: string | null; project: Project };

/** Planet's state, shared by its item in the project menu, its views, the tool and the offline sync. */
export type PlanetState = {
  readShown: () => Shown;
  /** The project of mine picked in My Projects, by its repo's name, whose Time travel shows. */
  readPicked: () => string | null;
  /** The id of the playlist that shows, or that showed last. */
  readPlaylist: () => string | null;
  /** How many times a playlist changed here, so the lists and the page that show playlists know to ask again. */
  readPlaylistChanges: () => number;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  show: (shown: Exclude<Shown, 'playlist'>) => void;
  /** Opens the Planet page at one playlist. */
  showPlaylist: (id: string) => void;
  notePlaylistChange: () => void;
  /** Opens My Projects with one project picked, to see its Time travel. */
  showTimeTravel: (repoName: string) => void;
  /** Keeps the picked project picked when it gets a new name, as one made offline does once it goes online. */
  renamePicked: (from: string, to: string) => void;
  /** What this browser keeps: read from local storage the first time it is needed. */
  readMemory: () => PlanetMemory;
  remember: (change: (memory: PlanetMemory) => PlanetMemory) => void;
  /** The sign-in dialog, while it shows, with the task to carry on with after. */
  readSignIn: () => { then: WaitingTask } | null;
  askToSignIn: (then: WaitingTask) => void;
  closeSignIn: () => void;
  /** Reads what this browser keeps again, after another tab changed it. */
  rereadMemory: () => void;
  /** Notes the project as it is now, just saved as a version or gone back to one. */
  markSaved: (project: Project) => void;
  /** Notes that the project as it is now is saved nowhere, after its draft was removed. */
  markUnsaved: () => void;
  /** True when the project changed since it was last saved as a version here, or that is not known. */
  hasUnsavedChanges: (project: Project) => boolean;
  /** Pictures already made or fetched, by a name like a repo's or a version's, so each is made once. */
  pictures: Map<string, Promise<string | null>>;
  // How each moment in Time travel looks, by its repo and id, drawn once.
  momentLooks: Map<string, Promise<MomentLook | null>>;
  /** The saves of the versions looked at last. */
  versionSaves: VersionSaves;
  /** The projects read to draw their blocks. */
  sharedBlocks: SharedBlocks;
  /** The moments the open project has been at, so "You are here" follows Undo and Redo. */
  places: MomentPlaces;
  /** The version each draft sent from this page became, or null when the server did not say. */
  sentDrafts: Map<string, string | null>;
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

// The drafts' database opens the first time it is needed, and once. One that failed to open is tried again next time.
function makeDraftOpener(): () => Promise<DraftStorage> {
  let drafts: Promise<DraftStorage> | undefined;
  return () => {
    if (drafts !== undefined) return drafts;
    const opening = openDraftStorage();
    drafts = opening;
    opening.catch(() => {
      drafts = undefined;
    });
    return opening;
  };
}

// What this browser keeps, read from local storage the first time.
function makeMemory(tell: () => void) {
  let memory: PlanetMemory | undefined;
  const readMemory = () => {
    memory ??= withUserId(loadMemory());
    return memory;
  };
  return {
    readMemory,
    remember(change: (memory: PlanetMemory) => PlanetMemory) {
      memory = change(readMemory());
      storeMemory(memory);
      tell();
    },
    rereadMemory() {
      memory = undefined;
      tell();
    },
  };
}

// The sign-in dialog opens over the page, the menu or the blocks, so it is not one of `Shown`.
function makeSignIn(tell: () => void) {
  let signIn: { then: WaitingTask } | null = null;
  const change = (next: typeof signIn) => {
    signIn = next;
    tell();
  };
  return {
    readSignIn: () => signIn,
    askToSignIn(then: WaitingTask) {
      change({ then });
    },
    closeSignIn() {
      change(null);
    },
  };
}

type Screens = Pick<
  PlanetState,
  | 'readShown'
  | 'readPicked'
  | 'readPlaylist'
  | 'show'
  | 'showPlaylist'
  | 'showTimeTravel'
  | 'renamePicked'
>;

// Which screen shows, the project picked in My Projects, and the playlist opened last.
function makeScreens(tell: () => void): Screens {
  let shown: Shown = 'nothing';
  let picked: string | null = null;
  let playlist: string | null = null;
  return {
    readShown: () => shown,
    readPicked: () => picked,
    readPlaylist: () => playlist,
    show(next) {
      shown = next;
      // My Projects opens on its list; only showTimeTravel opens it on one project.
      if (next === 'mine') picked = null;
      tell();
    },
    showPlaylist(id) {
      shown = 'playlist';
      playlist = id;
      tell();
    },
    showTimeTravel(repoName) {
      shown = 'mine';
      picked = repoName;
      tell();
    },
    renamePicked(from, to) {
      if (picked === from) picked = to;
    },
  };
}

function makePlaylistChanges(tell: () => void) {
  let changes = 0;
  return {
    readPlaylistChanges: () => changes,
    notePlaylistChange() {
      changes += 1;
      tell();
    },
  };
}

function makePlanetState(): PlanetState {
  // Every edit step makes a new project object, so the same object means nothing changed.
  let savedProject: Project | undefined;
  const listeners = makeListeners();
  return {
    subscribe: listeners.subscribe,
    ...makeScreens(listeners.tell),
    ...makePlaylistChanges(listeners.tell),
    ...makeMemory(listeners.tell),
    ...makeSignIn(listeners.tell),
    markSaved(project) {
      savedProject = project;
    },
    markUnsaved() {
      savedProject = undefined;
    },
    hasUnsavedChanges: (project) => project !== savedProject,
    pictures: new Map(),
    momentLooks: new Map(),
    versionSaves: makeVersionSaves(),
    sharedBlocks: makeSharedBlocks(),
    places: makeMomentPlaces(),
    sentDrafts: new Map(),
    openDrafts: makeDraftOpener(),
  };
}

// Each start stops following the page's address and the other tabs when it ends.
const stops = new WeakMap<PluginApi, () => void>();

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
  const stopAddress = followPlanetAddress(planet);
  const stopTabs = watchOtherTabs(planet.rereadMemory);
  stops.set(api, () => {
    stopAddress();
    stopTabs();
  });
  untrackWhenReplaced(api, planet);
  followUndo(api, planet);
}

/** Stops following the page's address and the other tabs as the plugin stops. */
export function stopPlanetState(api: PluginApi): void {
  stops.get(api)?.();
}

/** Planet's state for this start of the plugin. */
export function findPlanet(api: PluginApi): PlanetState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The planet plugin has not started');
  return state;
}

/** The press of Planet… in the project menu: opens the Planet menu. */
export function openMenu(api: PluginApi): void {
  findPlanet(api).show('menu');
}

/** The Home tile's press: opens Planet at Explore. */
export function openExplore(api: PluginApi): void {
  takeHomesEntry();
  findPlanet(api).show('explore');
}
