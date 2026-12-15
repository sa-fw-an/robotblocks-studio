import { useRef, useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { PublishForm } from '../planet-actions';
import { readMemory } from '../planet-memory';
import type { MyProject, PlanetMemory } from '../planet-memory';
import {
  deleteTask,
  openTask,
  publishTask,
  remixTask,
  reportTask,
  updateTask,
} from './planet-tasks';
import type { NamedProject, TaskParts } from './planet-tasks';

/** Planet's window state and what its buttons do. Each action says how it went in `message`. */
export type Planet = {
  server: ServerCheckService;
  memory: PlanetMemory;
  message: string;
  isBusy: boolean;
  say(key: string): void;
  open(project: NamedProject): void;
  remix(project: NamedProject): void;
  report(project: NamedProject): void;
  // With a target, the open project replaces that one of mine.
  publish(form: PublishForm, target: MyProject | null): void;
  remove(mine: MyProject): void;
};

// What this browser keeps lives in a ref too, so a task that ends later changes the newest copy.
function useMemory({ toolWindow }: ToolProps) {
  const [memory, setMemory] = useState(() => readMemory(toolWindow.saved));
  const latest = useRef(memory);
  const remember: TaskParts['remember'] = (change) => {
    latest.current = change(latest.current);
    setMemory(latest.current);
    toolWindow.save(latest.current);
  };
  return { memory, latest: () => latest.current, remember };
}

// One task at a time: the buttons wait while one runs, and how it went is said when it ends.
// A task that fails on the way, like a save file that can't be made, says so, and the person can try again.
function useTaskRunner({ api }: ToolProps) {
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
      });
  }
  return { message, isBusy, say, run };
}

/** Planet's state for one window, with what this browser keeps: its own projects' owner keys and the last remix. */
export function usePlanet(props: ToolProps): Planet {
  const { memory, latest, remember } = useMemory(props);
  const { message, isBusy, say, run } = useTaskRunner(props);
  const server = props.api.services.get<ServerCheckService>('server-check');
  const parts: TaskParts = { api: props.api, server, memory: latest, remember };
  return {
    server,
    memory,
    message,
    isBusy,
    say,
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
  };
}
