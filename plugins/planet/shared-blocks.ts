import type { PluginApi, Project } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { fetchSave } from './project-calls';
import { textToSave } from './save-text';

type FetchParts = { api: PluginApi; server: ServerCheckService; token: string | undefined };

/** The projects on Planet read for their blocks. Each is fetched once and kept until it changes here. */
export type SharedBlocks = {
  /** Reads a project without opening it, or gives null when its save can't be fetched or read. */
  read: (parts: FetchParts, repoName: string) => Promise<Project | null>;
  /** Drops a project that changed, so the next look at it reads the new one. */
  forget: (repoName: string) => void;
};

// A long list of cards asks for a few saves at a time, so it doesn't hold up the rest of the page.
const MOST_AT_ONCE = 3;

// Runs tasks a few at a time: the rest wait, and each one that ends lets the next one start.
function makeTurns() {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async function takeTurn<Value>(task: () => Promise<Value>): Promise<Value> {
    if (running < MOST_AT_ONCE) running += 1;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next === undefined) running -= 1;
      else next();
    }
  };
}

async function fetchProject({ api, server, token }: FetchParts, repoName: string) {
  const save = await fetchSave(server, repoName, token);
  const saveFile = save.isOk ? textToSave(save.value) : undefined;
  if (saveFile === undefined) return null;
  const read = await api.files.readFile(saveFile);
  return 'project' in read ? read.project : null;
}

/** Makes the store of projects read for their blocks, one for each start of the plugin. */
export function makeSharedBlocks(): SharedBlocks {
  const kept = new Map<string, Promise<Project | null>>();
  const takeTurn = makeTurns();
  return {
    async read(parts, repoName) {
      const reading = kept.get(repoName) ?? takeTurn(() => fetchProject(parts, repoName));
      kept.set(repoName, reading);
      const project = await reading;
      // One that failed is asked for again the next time its card shows.
      if (project === null) kept.delete(repoName);
      return project;
    },
    forget(repoName) {
      kept.delete(repoName);
    },
  };
}
