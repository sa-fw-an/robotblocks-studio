import { useState, useSyncExternalStore } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { PublishForm } from '../planet-actions';
import type { MyProject, PlanetMemory } from '../planet-memory';
import { findPlanet } from '../planet-state';
import type { PlanetState, Shown } from '../planet-state';
import {
  deleteTask,
  openTask,
  publishTask,
  remixTask,
  reportTask,
  updateTask,
} from './planet-tasks';
import type { NamedProject, TaskParts } from './planet-tasks';
import { goBackTask, openVersionTask, saveMomentTask } from './version-tasks';
import type { MomentForm } from './version-tasks';

/** Planet's state for its views, and what their buttons do. Each action says how it went in `message`. */
export type Planet = {
  api: PluginApi;
  server: ServerCheckService;
  state: PlanetState;
  shown: Shown;
  memory: PlanetMemory;
  message: string;
  isBusy: boolean;
  say: (key: string) => void;
  // Clears what the status line says, like when another screen shows.
  hush: () => void;
  open: (project: NamedProject) => void;
  remix: (project: NamedProject & { versions: number }) => void;
  report: (project: NamedProject) => void;
  // With a target, the open project replaces that one's newest version.
  publish: (form: PublishForm, target: MyProject | null) => void;
  remove: (mine: MyProject) => void;
  saveMoment: (form: MomentForm, target: MyProject) => void;
  openVersion: (target: MyProject, version: number) => void;
  goBack: (target: MyProject, version: number) => void;
};

// One task at a time: the buttons wait while one runs, and how it went is said when it ends. With the
// Planet page closed, it is said as a notification. A task that fails on the way says so, to try again.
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
        const isPageOpen = state.readShown() === 'explore' || state.readShown() === 'mine';
        if (!isPageOpen) api.notify(key);
      });
  }
  const hush = () => {
    setMessage('');
  };
  return { message, isBusy, say, hush, run };
}

type Actions = Omit<
  Planet,
  'api' | 'server' | 'state' | 'shown' | 'memory' | 'message' | 'isBusy' | 'say' | 'hush'
>;

// What Planet's buttons do: each runs one task.
function makeActions(parts: TaskParts, run: (task: () => Promise<string>) => void): Actions {
  return {
    open: (project) => {
      run(() => openTask(parts, project));
    },
    remix: (project) => {
      run(() => remixTask(parts, project));
    },
    report: (project) => {
      run(() => reportTask(parts, project));
    },
    publish: (form, target) => {
      run(() => (target === null ? publishTask(parts, form) : updateTask(parts, form, target)));
    },
    remove: (mine) => {
      run(() => deleteTask(parts, mine));
    },
    saveMoment: (form, target) => {
      run(() => saveMomentTask(parts, form, target));
    },
    openVersion: (target, version) => {
      run(() => openVersionTask(parts, target, version));
    },
    goBack: (target, version) => {
      run(() => goBackTask(parts, target, version));
    },
  };
}

/** Planet's state, with what this browser keeps: its own projects' owner keys and the last remix. */
export function usePlanet(api: PluginApi): Planet {
  const state = findPlanet(api);
  const shown = useSyncExternalStore(state.subscribe, state.readShown);
  const memory = useSyncExternalStore(state.subscribe, state.readMemory);
  const { message, isBusy, say, hush, run } = useTaskRunner(api, state);
  const server = api.services.get<ServerCheckService>('server-check');
  const parts: TaskParts = { api, server, planet: state };
  const status = { message, isBusy, say, hush };
  return { api, server, state, shown, memory, ...status, ...makeActions(parts, run) };
}
