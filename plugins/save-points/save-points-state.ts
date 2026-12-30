import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { makeSavePoint } from './make-save-point';
import { restoreSavePoint } from './restore-save-point';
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
  if (state.storage !== undefined) return state.storage;
  const opening = openSavePointStorage();
  state.storage = opening;
  // Storage that failed to open is opened again next time, so a passing problem doesn't stay forever.
  opening.catch(() => {
    if (state.storage === opening) state.storage = undefined;
  });
  return opening;
}

/** Reads the open project's save points from this browser. A private window may have no storage: the tool says so. */
export async function loadSavePoints(state: SavePointsState): Promise<void> {
  const projectId = state.api.program.read().id;
  show(state, { status: 'loading', projectId, savePoints: [] });
  try {
    const savePoints = await (await openStorage(state)).list(projectId);
    // Another project may have opened while this one's list was read.
    if (state.shown.projectId === projectId)
      show(state, { status: 'ready', projectId, savePoints });
  } catch {
    show(state, { status: 'unavailable', projectId, savePoints: [] });
  }
}

// Shows the list a change gave back, unless another project opened meanwhile: its own list stays on show.
function showChanged(state: SavePointsState, projectId: string, savePoints: SavePoint[]): void {
  if (state.shown.projectId === projectId) show(state, { status: 'ready', projectId, savePoints });
}

/** Keeps the project as it is now as a new save point, first in its project's list. */
export async function addSavePoint(state: SavePointsState, name: string): Promise<void> {
  const { savePoint, saveFile } = await makeSavePoint(state.api, name, new Date());
  const savePoints = await (await openStorage(state)).add(savePoint, saveFile);
  showChanged(state, savePoint.projectId, savePoints);
}

export async function renameSavePoint(state: SavePointsState, id: string, name: string) {
  const { projectId } = state.shown;
  const savePoints = await (await openStorage(state)).rename(projectId, id, name);
  showChanged(state, projectId, savePoints);
}

export async function deleteSavePoint(state: SavePointsState, id: string): Promise<void> {
  const { projectId } = state.shown;
  const savePoints = await (await openStorage(state)).remove(projectId, id);
  showChanged(state, projectId, savePoints);
}

/** Puts a save file in place of the open project, keeping the project now as a save point first, so its work stays
    after a reload too, when Undo is gone. Gives back the problem when it can't be read. */
export function restoreKeeping(
  state: SavePointsState,
  saveFile: Uint8Array,
  keepName: string,
): Promise<string | undefined> {
  return restoreSavePoint(state.api, saveFile, async () => {
    if (state.api.program.read().stacks.length > 0) await addSavePoint(state, keepName);
  });
}

/** Reads the save point's save file, which the list leaves out, and restores it. Gives back the problem when it can't be restored. */
export async function restoreFrom(
  state: SavePointsState,
  savePoint: SavePoint,
): Promise<string | undefined> {
  const saveFile = await (await openStorage(state)).readSaveFile(savePoint.id);
  if (saveFile === undefined) return 'missing';
  const keepName = nameWithWord(state.api, 'beforeRestoring', '{name}', savePoint.name);
  const problem = await restoreKeeping(state, saveFile, keepName);
  if (problem === undefined) {
    const { projectId, made } = savePoint;
    state.api.messages.send('save-points.restored', { projectId, made });
  }
  return problem;
}

// A project deleted for good can never be opened again, so its save points go too.
async function forgetProject(state: SavePointsState, projectId: string): Promise<void> {
  try {
    await (await openStorage(state)).removeProject(projectId);
  } catch {
    state.api.notify('storageFailed', { kind: 'error' });
  }
}

function nameWithWord(api: PluginApi, key: string, place: string, word: string): string {
  return api.text.find(key).replace(place, () => word);
}

// Named after what comes in, so the list says what this save point was kept before.
function nameBeforeOpening(api: PluginApi, title: string): string {
  if (title === '') return api.text.find('beforeOpeningUntitled');
  return nameWithWord(api, 'beforeOpening', '{title}', title);
}

/** Calls `listener` whenever the shown save points change. Gives back a function that stops it. */
export function listenToSavePoints(state: SavePointsState, listener: () => void): () => void {
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
}

/** Starts the state for this plugin. Opening another project shows that project's save points in an open tool;
    Replace keeps a save point of the old project first; deleting a project for good deletes its save points. */
export function startSavePointsState(api: PluginApi): void {
  const shown: ShownSavePoints = { status: 'loading', projectId: '', savePoints: [] };
  const state: SavePointsState = { api, storage: undefined, shown, listeners: new Set() };
  states.set(api, state);
  api.messages.on('program.opened', () => {
    if (state.listeners.size > 0) void loadSavePoints(state);
  });
  // One that can't be written rejects, and the app keeps the old project in Recently deleted instead.
  api.files.beforeReplace(({ title }) => addSavePoint(state, nameBeforeOpening(api, title)));
  api.messages.on('app.projectDeleted', ({ data }) => {
    const projectId = isPlainObject(data) ? data.id : undefined;
    if (typeof projectId === 'string') void forgetProject(state, projectId);
  });
}
