import { makeEmptyProject, readSaveFile } from '@rbs/program';
import type { Kernel } from '@rbs/kernel';
import type { AssetFiles, OpenProblem, Program } from '@rbs/program';
import type { Position, Project, ProjectAsset, ReadFileResult } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { AppStorage } from '../storage';
import { blobWrites, listBlobHashes } from './asset-blobs';
import { startAutosave } from './autosave';
import type { Autosave } from './autosave';
import { exportAll, importBackup } from './backup';
import type { Database } from './database';
import { watchOtherTabs } from './other-tabs';
import type { OtherTabs } from './other-tabs';
import { mergeFromFile, mergeProject, mergeWithFiles } from './project-merge';
import type { MergeParts } from './project-merge';
import { fileNameFor, makeSaveFile, newProjectId, settleSameProject } from './project-files';
import type { ChooseForSameProject } from './project-files';
import * as store from './project-store';
import type { ProjectSummary } from './project-store';
import { readFileWithoutOpening } from './read-file';
import { deleteUnusedFiles, whenOnlyTab } from './unused-files';
import { keepUpgradeBackup, listUpgradeBackups, upgradeBackupFile } from './upgrade-backup';
import { makeUserSettings } from './user-settings';

/** Reads one of an example's asset files by its path in the project, like `assets/a1.png`. */
export type ReadAssetFile = (path: string) => Promise<Uint8Array | undefined>;

/** What the storage part works with. `channelName` is usually `storageName(location.href)`. */
export type ProjectStorageParts = {
  database: Database;
  program: Program;
  source: ProjectSource;
  channelName: string;
  appVersion: string;
  onOpenElsewhere: (projectId: string) => void;
  // A deleted project is told to plugins as `app.projectDeleted`.
  messages: Pick<Kernel['messages'], 'send'>;
};

/** Everything My Projects, the app menu and the update prompt need from browser storage. */
export type ProjectStorage = {
  appStorage: AppStorage;
  listProjects(): Promise<ProjectSummary[]>;
  /** Opens the last opened project, or a new one if none is stored. Call it once at start. */
  openLastProject(): Promise<OpenProblem[]>;
  openProject(id: string): Promise<OpenProblem[]>;
  newProject(): Promise<void>;
  renameProject(id: string, title: string): Promise<void>;
  deleteProject(id: string): Promise<void>;
  saveToFile(untitled: string): Promise<{ fileName: string; bytes: Uint8Array }>;
  /** The open project's save file, the same bytes Save writes, for `api.files.saveFile`. */
  saveFile(): Promise<Uint8Array>;
  /** Reads save file bytes without opening them, for `api.files.readFile`. */
  readFile(bytes: Uint8Array): Promise<ReadFileResult>;
  openFromFile(bytes: Uint8Array, choose: ChooseForSameProject): Promise<OpenProblem[]>;
  /** The device file a project was opened from or saved to, so Save can write back to it. */
  fileHandleOf(id: string): Promise<FileSystemFileHandle | undefined>;
  keepFileHandle(id: string, handle: FileSystemFileHandle): Promise<void>;
  /** Opens a copy of an example as a new project in My Projects, with its asset files, so the example never changes. */
  openExample(projectText: string, readAssetFile: ReadAssetFile): Promise<OpenProblem[]>;
  /** The project open now, so opening another asks "Replace or merge?" only when it has blocks. */
  currentProject(): Project;
  /** These add another project's blocks and files to the open one at `at`, as one edit step. */
  mergeProject(id: string, at: Position): Promise<OpenProblem[]>;
  mergeFromFile(bytes: Uint8Array, at: Position): Promise<OpenProblem[]>;
  mergeExample(
    projectText: string,
    readAssetFile: ReadAssetFile,
    at: Position,
  ): Promise<OpenProblem[]>;
  exportAll(): Promise<Uint8Array>;
  importBackup(bytes: Uint8Array, choose: ChooseForSameProject): Promise<void>;
  /** The ids of the projects that have a backup from before an upgrade. */
  listUpgradeBackups(): Promise<Set<string>>;
  /** A project's backup from before its upgrade, as a save file to download. */
  upgradeBackupFile(id: string, untitled: string): Promise<{ fileName: string; bytes: Uint8Array }>;
  /** Deletes stored files nothing uses any more, if this is the only tab of the app. Call it once, after the last project opens. */
  cleanUpUnusedFiles(): Promise<void>;
  /** Hashes of the assets stored in this browser, for `pasteFragment`. */
  storedAssetHashes(): Promise<Set<string>>;
  /** Saves any waiting change now: before a reload or a plugin rebuild. */
  flush(): Promise<void>;
};

type Running = ProjectStorageParts & { autosave: Autosave; otherTabs: OtherTabs };

const LAST_PROJECT_KEY = 'lastProject';

// Every save says which version of the app saved it.
function saveProjectText(running: Running): string {
  running.program.setAppVersion(running.appVersion);
  return running.program.save();
}

// Anything waiting for the old project is saved before another one replaces it.
async function openText(running: Running, projectText: string): Promise<OpenProblem[]> {
  await running.autosave.flush();
  const problems = running.program.open(projectText);
  const id = running.program.read().id;
  running.otherTabs.announce(id);
  await running.database.write([{ store: 'appState', key: LAST_PROJECT_KEY, value: id }]);
  return problems;
}

async function openProject(running: Running, id: string): Promise<OpenProblem[]> {
  const text = await store.readProjectText(running.database, id);
  if (text === undefined) throw new Error(`Project ${id} is not stored`);
  const problems = await openText(running, text);
  await keepUpgradeBackup(running.database, text, running.program.read());
  return problems;
}

// Asked when the first project is made, never on first load. Missing over plain http.
function askToKeepStorageSafe(): void {
  if ('storage' in navigator) void navigator.storage.persist();
}

async function newProject(running: Running): Promise<void> {
  if ((await store.listProjects(running.database)).length === 0) askToKeepStorageSafe();
  const project = makeEmptyProject({
    id: newProjectId(),
    title: '',
    now: new Date().toISOString(),
    appVersion: running.appVersion,
  });
  await openText(running, JSON.stringify(project));
  await running.database.write(store.projectWrites(saveProjectText(running)));
}

// The last opened project if it is still stored, else the last changed one, else a new one.
async function openLastProject(running: Running): Promise<OpenProblem[]> {
  const lastOpened = await running.database.read('appState', LAST_PROJECT_KEY);
  const projects = await store.listProjects(running.database);
  const last = projects.find((project) => project.id === lastOpened) ?? projects[0];
  if (last !== undefined) return openProject(running, last.id);
  await newProject(running);
  return [];
}

async function renameProject(running: Running, id: string, title: string): Promise<void> {
  if (running.program.read().id !== id) {
    await store.renameStoredProject(running.database, id, title);
    return;
  }
  running.program.setTitle(title);
  await running.database.write(store.projectWrites(saveProjectText(running)));
}

// Another project opens first, so a waiting autosave can't bring the deleted one back.
async function deleteProject(running: Running, id: string): Promise<void> {
  if (running.program.read().id === id) {
    const projects = await store.listProjects(running.database);
    const other = projects.find((project) => project.id !== id);
    if (other === undefined) await newProject(running);
    else await openProject(running, other.id);
  }
  await store.deleteProject(running.database, id);
  running.messages.send('app.projectDeleted', { id });
}

// Read back from browser storage, so it is checked before use.
async function fileHandleOf(database: Database, id: string) {
  const handle = await database.read('fileHandles', id);
  return handle instanceof FileSystemFileHandle ? handle : undefined;
}

function keepFileHandle(database: Database, id: string, handle: FileSystemFileHandle) {
  return database.write([{ store: 'fileHandles', key: id, value: handle }]);
}

function saveFile(running: Running): Promise<Uint8Array> {
  const project = running.program.read();
  return makeSaveFile(running.database, saveProjectText(running), project.assets);
}

async function saveToFile(running: Running, untitled: string) {
  const bytes = await saveFile(running);
  return { fileName: fileNameFor(running.program.read().title, untitled, 'rbs'), bytes };
}

// Opening a file adds it to My Projects as its own entry, with its asset files.
// The files are stored first, so the editor's thumbnails find them as soon as the project shows.
async function openFromFile(
  running: Running,
  bytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<OpenProblem[]> {
  const contents = readSaveFile(bytes);
  const projectText = await settleSameProject(running.database, contents.projectText, choose);
  await running.database.write(await blobWrites(store.assetsOf(projectText), contents.assetFiles));
  const problems = await openText(running, projectText);
  await running.database.write(store.projectWrites(saveProjectText(running)));
  return problems;
}

// An example's asset files, by their path in the project, read the way a save file holds them.
async function readExampleAssets(
  assets: readonly ProjectAsset[],
  readAssetFile: ReadAssetFile,
): Promise<AssetFiles> {
  const files = new Map<string, Uint8Array>();
  for (const asset of assets) {
    const bytes = await readAssetFile(asset.file);
    if (bytes !== undefined) files.set(asset.file, bytes);
  }
  return files;
}

// The copy gets a new id and today's date, so it is a project of its own. Its files are stored first, as for a file.
async function openExample(
  running: Running,
  projectText: string,
  readAssetFile: ReadAssetFile,
): Promise<OpenProblem[]> {
  const now = new Date().toISOString();
  const withId = store.withField(projectText, 'id', newProjectId());
  const copyText = store.withField(store.withField(withId, 'created', now), 'modified', now);
  const assets = store.assetsOf(copyText);
  await running.database.write(
    await blobWrites(assets, await readExampleAssets(assets, readAssetFile)),
  );
  const problems = await openText(running, copyText);
  await running.database.write(store.projectWrites(saveProjectText(running)));
  return problems;
}

async function mergeExample(
  parts: MergeParts,
  projectText: string,
  readAssetFile: ReadAssetFile,
  at: Position,
): Promise<OpenProblem[]> {
  const files = await readExampleAssets(store.assetsOf(projectText), readAssetFile);
  return mergeWithFiles(parts, projectText, files, at);
}

// The open project is saved first, and opened again if the backup replaced it, so autosave can't write the old copy back.
async function importBackupOver(
  running: Running,
  bytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<void> {
  await running.autosave.flush();
  const storedIds = await importBackup(running.database, bytes, choose);
  const openId = running.program.read().id;
  if (storedIds.includes(openId)) await openProject(running, openId);
}

// Saving to and opening from save files, and the device files they were opened from.
function makeFileActions(running: Running) {
  return {
    saveToFile: (untitled: string) => saveToFile(running, untitled),
    saveFile: () => saveFile(running),
    readFile: (bytes: Uint8Array) => readFileWithoutOpening(running, bytes),
    openFromFile: (bytes: Uint8Array, choose: ChooseForSameProject) =>
      openFromFile(running, bytes, choose),
    fileHandleOf: (id: string) => fileHandleOf(running.database, id),
    keepFileHandle: (id: string, handle: FileSystemFileHandle) =>
      keepFileHandle(running.database, id, handle),
  };
}

/** Starts autosave and the other-tab warning, and gives back the storage part's actions. */
export function startProjectStorage(parts: ProjectStorageParts): ProjectStorage {
  const autosave = startAutosave(parts);
  const otherTabs = watchOtherTabs(parts.channelName, parts.onOpenElsewhere);
  const running: Running = { ...parts, autosave, otherTabs };
  return {
    appStorage: {
      ...makeUserSettings(parts.database),
      onSaveState: (listener) => autosave.onSaveState(listener),
    },
    listProjects: () => store.listProjects(parts.database),
    openLastProject: () => openLastProject(running),
    openProject: (id) => openProject(running, id),
    newProject: () => newProject(running),
    renameProject: (id, title) => renameProject(running, id, title),
    deleteProject: (id) => deleteProject(running, id),
    ...makeFileActions(running),
    openExample: (projectText, readAssetFile) => openExample(running, projectText, readAssetFile),
    currentProject: () => parts.program.read(),
    mergeProject: (id, at) => mergeProject(parts, id, at),
    mergeFromFile: (bytes, at) => mergeFromFile(parts, bytes, at),
    mergeExample: (projectText, readAssetFile, at) =>
      mergeExample(parts, projectText, readAssetFile, at),
    exportAll: async () => {
      await autosave.flush();
      return exportAll(parts.database);
    },
    importBackup: (bytes, choose) => importBackupOver(running, bytes, choose),
    listUpgradeBackups: () => listUpgradeBackups(parts.database),
    upgradeBackupFile: (id, untitled) => upgradeBackupFile(parts.database, id, untitled),
    cleanUpUnusedFiles: () =>
      whenOnlyTab(parts.channelName, () =>
        deleteUnusedFiles(parts.database, () => parts.program.read()),
      ),
    storedAssetHashes: () => listBlobHashes(parts.database),
    flush: () => autosave.flush(),
  };
}
