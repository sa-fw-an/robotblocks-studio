import type { PluginApi } from '@rbs/plugin-api';
import { makeSavePoint } from './make-save-point';
import { withNewName, withNewSavePoint, withoutSavePoint } from './save-point';
import type { SavePoint } from './save-point';
import { openSavePointStorage } from './save-point-database';
import type { SavePointStorage } from './save-point-database';

/** What the Save points tool shows: the open project's save points, once this browser has read them. */
export type ShownSavePoints = {
  status: 'loading' | 'ready' | 'unavailable';
  projectId: string;
  savePoints: SavePoint[];
};

/** The open project's save points, and the tool views that show them. */
export type SavePointsState = {
  api: PluginApi;
  // Opened when a view first needs it, so the plugin starts even where the browser has no storage.
  storage: Promise<SavePointStorage> | undefined;
  shown: ShownSavePoints;
  listeners: Set<() => void>;
};

// A tool view gets only the plugin's `api`, so it finds the state by it.
const states = new WeakMap<PluginApi, SavePointsState>();

export function findSavePointsState(api: PluginApi): SavePointsState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The save-points plugin has not started');
  return state;
}

function show(state: SavePointsState, shown: ShownSavePoints): void {
  state.shown = shown;
  for (const listener of state.listeners) listener();
}

function openStorage(state: SavePointsState): Promise<SavePointStorage> {
  state.storage ??= openSavePointStorage();
  return state.storage;
}

/** Reads the open project's save points from this browser. A private window may have no storage: the tool says so. */
export async function loadSavePoints(state: SavePointsState): Promise<void> {
  const projectId = state.api.program.read().id;
  show(state, { status: 'loading', projectId, savePoints: [] });
  try {
    const savePoints = await (await openStorage(state)).read(projectId);
    // Another project may have opened while this one's list was read.
    if (state.shown.projectId === projectId)
      show(state, { status: 'ready', projectId, savePoints });
  } catch {
    show(state, { status: 'unavailable', projectId, savePoints: [] });
  }
}

async function changeList(
  state: SavePointsState,
  makeList: (savePoints: readonly SavePoint[]) => SavePoint[],
): Promise<void> {
  const { projectId } = state.shown;
  const savePoints = makeList(state.shown.savePoints);
  await (await openStorage(state)).write(projectId, savePoints);
  show(state, { status: 'ready', projectId, savePoints });
}

/** Keeps the project as it is now as a new save point, first in the list. */
export async function addSavePoint(state: SavePointsState, name: string): Promise<void> {
  const added = await makeSavePoint(state.api, name, new Date());
  await changeList(state, (savePoints) => withNewSavePoint(savePoints, added));
}

export function renameSavePoint(state: SavePointsState, id: string, name: string): Promise<void> {
  return changeList(state, (savePoints) => withNewName(savePoints, id, name));
}

export function deleteSavePoint(state: SavePointsState, id: string): Promise<void> {
  return changeList(state, (savePoints) => withoutSavePoint(savePoints, id));
}

/** Calls `listener` whenever the shown save points change. Gives back a function that stops it. */
export function listenToSavePoints(state: SavePointsState, listener: () => void): () => void {
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
}

/** Starts the state for this plugin. Opening another project shows that project's save points in an open tool. */
export function startSavePointsState(api: PluginApi): void {
  const shown: ShownSavePoints = { status: 'loading', projectId: '', savePoints: [] };
  const state: SavePointsState = { api, storage: undefined, shown, listeners: new Set() };
  states.set(api, state);
  api.messages.on('program.opened', () => {
    if (state.listeners.size > 0) void loadSavePoints(state);
  });
}
