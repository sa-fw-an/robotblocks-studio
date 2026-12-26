import { useSyncExternalStore } from 'react';
import { offeredFeatures } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { MyProject, PlanetMemory } from '../planet-memory';
import { findPlanet } from '../planet-state';
import type { PlanetState, WaitingTask } from '../planet-state';
import type { Details } from '../project-calls';
import type { PlaylistSummary } from '../read-playlists';
import type { Offer } from '../read-versions';
import type { Shown } from '../shown-screens';
import { carryOnTask, signOutTask } from './account-tasks';
import { removeDraftTask, removeWaitingTask } from './draft-tasks';
import { downloadTask, openTask, remixTask, reportTask } from './explore-tasks';
import type { NamedProject } from './explore-tasks';
import type { Moment } from './moments';
import { branchTask, closeOfferTask, offerTask, openOfferTask } from './offer-tasks';
import { deletePlaylistTask, reportPlaylistTask } from './playlist-tasks';
import { changeDetailsTask, deleteTask, hideTask, shareTask, trackTask } from './project-tasks';
import type { ProjectForm } from './project-tasks';
import type { TaskParts } from './task-parts';
import { useTaskRunner } from './use-task-runner';
import type { Run } from './use-task-runner';
import { clearChangesTask, goBackTask, openMomentTask, saveMomentTask } from './version-tasks';

/** What Planet's buttons do: each runs one task, and says how it went. */
type PlanetActions = {
  open: (project: NamedProject) => void;
  remix: (project: NamedProject, withHistory: boolean) => void;
  report: (project: NamedProject, reason: string) => void;
  download: (project: NamedProject) => void;
  track: (form: ProjectForm) => void;
  share: (form: ProjectForm, target: MyProject) => void;
  hide: (target: MyProject) => void;
  changeDetails: (details: Details, target: MyProject) => void;
  deleteProject: (target: MyProject) => void;
  saveMoment: (message: string, target: MyProject) => void;
  // Saves a moment first, then goes back, from the unsaved-changes question.
  saveThenGoBack: (message: string, target: MyProject, moment: Moment) => void;
  openMoment: (target: MyProject, moment: Moment) => void;
  goBack: (target: MyProject, moment: Moment) => void;
  clearChanges: (target: MyProject, here: Moment) => void;
  removeDraft: (target: MyProject, id: string) => void;
  removeWaiting: (target: MyProject) => void;
  branch: (target: MyProject, name: string) => void;
  offer: (target: MyProject) => void;
  openOffer: (target: MyProject, offer: Offer) => void;
  closeOffer: (target: MyProject, offer: Offer) => void;
  deletePlaylist: (playlist: PlaylistSummary) => void;
  reportPlaylist: (playlist: PlaylistSummary, reason: string) => void;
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
  say: (key: string) => void;
  // Clears what the status line says, like when another screen shows.
  hush: () => void;
};

// What Explore and My projects' buttons do with a whole project.
function projectActions(parts: TaskParts, run: Run) {
  return {
    open: (project: NamedProject) => {
      run(() => openTask(parts, project));
    },
    remix: (project: NamedProject, withHistory: boolean) => {
      run(() => remixTask(parts, project, withHistory));
    },
    report: (project: NamedProject, reason: string) => {
      run(() => reportTask(parts, project, reason));
    },
    download: (project: NamedProject) => {
      run(() => downloadTask(parts, project));
    },
    track: (form: ProjectForm) => {
      run(() => trackTask(parts, form));
    },
    share: (form: ProjectForm, target: MyProject) => {
      run(() => shareTask(parts, form, target));
    },
    hide: (target: MyProject) => {
      run(() => hideTask(parts, target));
    },
    changeDetails: (details: Details, target: MyProject) => {
      run(() => changeDetailsTask(parts, details, target));
    },
    deleteProject: (target: MyProject) => {
      run(() => deleteTask(parts, target));
    },
    removeWaiting: (target: MyProject) => {
      run(() => removeWaitingTask(parts, target));
    },
  };
}

// What Time travel's buttons do with one project's moments.
function momentActions(parts: TaskParts, run: Run) {
  return {
    saveMoment: (message: string, target: MyProject) => {
      run(() => saveMomentTask(parts, message, target));
    },
    saveThenGoBack: (message: string, target: MyProject, moment: Moment) => {
      run(async () => {
        const saved = await saveMomentTask(parts, message, target);
        return saved.startsWith('done.') ? goBackTask(parts, target, moment) : saved;
      });
    },
    openMoment: (target: MyProject, moment: Moment) => {
      run(() => openMomentTask(parts, target, moment));
    },
    goBack: (target: MyProject, moment: Moment) => {
      run(() => goBackTask(parts, target, moment));
    },
    clearChanges: (target: MyProject, here: Moment) => {
      run(() => clearChangesTask(parts, target, here));
    },
    removeDraft: (target: MyProject, id: string) => {
      run(() => removeDraftTask(parts, target, id));
    },
    branch: (target: MyProject, name: string) => {
      run(() => branchTask(parts, target, name));
    },
    offer: (target: MyProject) => {
      run(() => offerTask(parts, target));
    },
    openOffer: (target: MyProject, offer: Offer) => {
      run(() => openOfferTask(parts, target, offer));
    },
    closeOffer: (target: MyProject, offer: Offer) => {
      run(() => closeOfferTask(parts, target, offer));
    },
  };
}

function playlistActions(parts: TaskParts, run: Run) {
  return {
    deletePlaylist: (playlist: PlaylistSummary) => {
      run(() => deletePlaylistTask(parts, playlist));
    },
    reportPlaylist: (playlist: PlaylistSummary, reason: string) => {
      run(() => reportPlaylistTask(parts, playlist, reason));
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
    ...playlistActions(parts, run),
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
  const status = { message, isBusy, say, hush };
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
