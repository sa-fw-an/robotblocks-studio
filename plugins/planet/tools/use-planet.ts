import { useState, useSyncExternalStore } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import { goToBlocks } from '../planet-address';
import type { MyProject, PlanetMemory } from '../planet-memory';
import { findPlanet } from '../planet-state';
import type { PlanetState, Shown } from '../planet-state';
import type { Offer } from '../read-versions';
import { syncAndTell } from '../watch-online';
import { downloadTask, openTask, remixTask, reportTask } from './explore-tasks';
import type { NamedProject } from './explore-tasks';
import type { Moment } from './moments';
import { branchTask, closeOfferTask, offerTask, openOfferTask } from './offer-tasks';
import { hideTask, shareTask, trackTask } from './project-tasks';
import type { ProjectForm } from './project-tasks';
import type { TaskParts } from './task-parts';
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
  saveMoment: (message: string, target: MyProject) => void;
  // Saves a moment first, then goes back, from the unsaved-changes question.
  saveThenGoBack: (message: string, target: MyProject, moment: Moment) => void;
  openMoment: (target: MyProject, moment: Moment) => void;
  goBack: (target: MyProject, moment: Moment) => void;
  clearChanges: (target: MyProject, here: Moment) => void;
  branch: (target: MyProject, name: string) => void;
  offer: (target: MyProject) => void;
  openOffer: (offer: Offer) => void;
  closeOffer: (target: MyProject, offer: Offer) => void;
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
  memory: PlanetMemory;
  message: string;
  isBusy: boolean;
  say: (key: string) => void;
  // Clears what the status line says, like when another screen shows.
  hush: () => void;
};

// These opened a project, or added one to the project that is open, so the blocks come into view.
const OPENED = ['done.opened', 'done.remixOpened', 'done.remixKept'];

// One task at a time: the buttons wait while one runs, and how it went is said when it ends. With the
// Planet page closed, it is said as a notification. A task that went well is a good time to send drafts.
function useTaskRunner(api: PluginApi, state: PlanetState) {
  const [message, setMessage] = useState('');
  const [isBusy, setBusy] = useState(false);
  const say = (key: string) => {
    setMessage(api.text.find(key));
  };
  function run(task: () => Promise<string>): void {
    setBusy(true);
    say('done.working');
    void task()
      .catch(() => 'problems.other')
      .then((key) => {
        say(key);
        setBusy(false);
        if (OPENED.includes(key)) goToBlocks(state);
        const isPageOpen = state.readShown() === 'explore' || state.readShown() === 'mine';
        if (!isPageOpen) api.notify(key);
        if (key.startsWith('done.') && navigator.onLine) void syncAndTell(api);
      });
  }
  const hush = () => {
    setMessage('');
  };
  return { message, isBusy, say, hush, run };
}

type Run = (task: () => Promise<string>) => void;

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
    branch: (target: MyProject, name: string) => {
      run(() => branchTask(parts, target, name));
    },
    offer: (target: MyProject) => {
      run(() => offerTask(parts, target));
    },
    openOffer: (offer: Offer) => {
      run(() => openOfferTask(parts, offer));
    },
    closeOffer: (target: MyProject, offer: Offer) => {
      run(() => closeOfferTask(parts, target, offer));
    },
  };
}

function makeActions(parts: TaskParts, run: Run): PlanetActions {
  return { ...projectActions(parts, run), ...momentActions(parts, run) };
}

/** Planet's state, with what this browser keeps: its own projects' owner keys, likes and reports. */
export function usePlanet(api: PluginApi): Planet {
  const state = findPlanet(api);
  const shown = useSyncExternalStore(state.subscribe, state.readShown);
  const picked = useSyncExternalStore(state.subscribe, state.readPicked);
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
    memory,
    ...status,
    ...makeActions(parts, run),
  };
}
