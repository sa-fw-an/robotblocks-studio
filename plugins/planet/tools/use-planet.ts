import { useSyncExternalStore } from 'react';
import { offeredFeatures } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { MyProject, PlanetMemory } from '../planet-memory';
import { findPlanet } from '../planet-state';
import type { PlanetState, WaitingTask } from '../planet-state';
import type { Offer } from '../read-versions';
import type { Shown } from '../shown-screens';
import { carryOnTask, signOutTask } from './account-tasks';
import { downloadTask, openTask, remixTask } from './explore-tasks';
import type { NamedProject } from './explore-tasks';
import type { Moment } from './moments';
import { closeOfferTask, openOfferTask } from './offer-tasks';
import type { TaskParts } from './task-parts';
import { useTaskRunner } from './use-task-runner';
import type { Run } from './use-task-runner';
import { goBackTask, openMomentTask } from './version-tasks';

/** What Planet's buttons do: each runs one task, and says how it went. */
type PlanetActions = {
  open: (project: NamedProject) => void;
  remix: (project: NamedProject, withHistory: boolean) => void;
  download: (project: NamedProject) => void;
  openMoment: (target: MyProject, moment: Moment) => void;
  goBack: (target: MyProject, moment: Moment) => void;
  openOffer: (target: MyProject, offer: Offer) => void;
  closeOffer: (target: MyProject, offer: Offer) => void;
  // After signing in: brings in the account's projects, then does what waited for it.
  carryOn: (then: WaitingTask) => void;
  signOut: () => void;
};

/** Planet's state for its views, and what their buttons do. Each action says how it went in `message`. */
export type Planet = PlanetActions & {
  api: PluginApi;
  server: ServerCheckService;
  state: PlanetState;
  // The same parts a task gets, for views that fetch on their own, like pictures.
  parts: TaskParts;
  shown: Shown;
  picked: string | null;
  // The id of the playlist that shows.
  playlist: string | null;
  // Whether the server has playlists: an older one, or none, does not, and then nothing about them shows.
  hasPlaylists: boolean;
  memory: PlanetMemory;
  message: string;
  isBusy: boolean;
  run: Run;
  say: (key: string) => void;
  // Clears what the status line says, like when another screen shows.
  hush: () => void;
};

// What Explore and My Projects' buttons do with a whole project.
function projectActions(parts: TaskParts, run: Run) {
  return {
    open: (project: NamedProject) => {
      run(() => openTask(parts, project));
    },
    remix: (project: NamedProject, withHistory: boolean) => {
      run(() => remixTask(parts, project, withHistory));
    },
    download: (project: NamedProject) => {
      run(() => downloadTask(parts, project));
    },
  };
}

// What Time travel's buttons do with one project's moments.
function momentActions(parts: TaskParts, run: Run) {
  return {
    openMoment: (target: MyProject, moment: Moment) => {
      run(() => openMomentTask(parts, target, moment));
    },
    goBack: (target: MyProject, moment: Moment) => {
      run(() => goBackTask(parts, target, moment));
    },
    openOffer: (target: MyProject, offer: Offer) => {
      run(() => openOfferTask(parts, target, offer));
    },
    closeOffer: (target: MyProject, offer: Offer) => {
      run(() => closeOfferTask(parts, target, offer));
    },
  };
}

function makeActions(parts: TaskParts, run: Run): PlanetActions {
  const accountActions = {
    carryOn: (then: WaitingTask) => {
      run(() => carryOnTask(parts, then));
    },
    signOut: () => {
      run(() => signOutTask(parts));
    },
  };
  return {
    ...projectActions(parts, run),
    ...momentActions(parts, run),
    ...accountActions,
  };
}

function useHasPlaylists({ server }: PluginApi): boolean {
  return useSyncExternalStore(
    (listener) => server.watchConnection(listener),
    () => offeredFeatures(server.connection()).includes('planet-playlists'),
  );
}

/** Planet's state, with what this browser keeps: who is signed in, their projects, likes and reports. */
export function usePlanet(api: PluginApi): Planet {
  const state = findPlanet(api);
  const shown = useSyncExternalStore(state.subscribe, state.readShown);
  const picked = useSyncExternalStore(state.subscribe, state.readPicked);
  const playlist = useSyncExternalStore(state.subscribe, state.readPlaylist);
  const hasPlaylists = useHasPlaylists(api);
  const memory = useSyncExternalStore(state.subscribe, state.readMemory);
  const { message, isBusy, say, hush, run } = useTaskRunner(api, state);
  const server = api.services.get<ServerCheckService>('server-check');
  const parts: TaskParts = { api, server, planet: state };
  const status = { message, isBusy, run, say, hush };
  return {
    api,
    server,
    state,
    parts,
    shown,
    picked,
    playlist,
    hasPlaylists,
    memory,
    ...status,
    ...makeActions(parts, run),
  };
}
