import { ProjectFileError, readSaveFile } from '@rbs/program';
import type { Kernel } from '@rbs/kernel';
import type { OpenProblem, Program, ProjectFileProblem } from '@rbs/program';
import type {
  PlainObject,
  Position,
  Project,
  ReadFileResult,
  ReplaceKeeper,
} from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { AppStorage, SaveState } from '../storage';
import { listBlobHashes } from './asset-blobs';
import { startAutosave } from './autosave';
import { readExampleAssets } from './example-assets';
import type { ReadAssetFile } from './example-assets';
import { exportAll, importBackup } from './backup';
import type { UnsavedProject } from './backup';
import { catchUp, catchUpOnReturn } from './catch-up';
import type { Database } from './database';
import { isQuotaError, unlessDiskFull } from './disk-full';
import { makeLastMomentCopies } from './last-moment-copy';
import { watchOtherTabs } from './other-tabs';
import {
  LAST_PROJECT_KEY,
  openAsNewEntry,
  openText,
  replaceOpenProject,
  saveProjectText,
} from './open-text';
import type { Running } from './open-text';
import { mergeFromFile, mergeProject, mergeWithFiles } from './project-merge';
import type { MergeParts } from './project-merge';
import { isOpenProjectBlank } from './blank-project';
import {
  deleteOldDeletedProjects,
  makeDeletedProjectActions,
  moveToDeleted,
} from './deleted-projects';
import type { DeletedProjectActions } from './deleted-projects';
import { giveFirstBlocks, makeNewProject, newProject } from './new-project';
import type { FirstBlocks } from './new-project';
import {
  fileHandleOf,
  fileNameFor,
  keepFileHandle,
  makeSaveFile,
  newProjectId,
} from './project-files';
import type { ChooseForSameProject } from './project-files';
import * as store from './project-store';
import type { ProjectSummary } from './project-store';
import { readFileWithoutOpening } from './read-file';
import { duplicateStoredProject, readStoredProject, storedProjectFile } from './stored-projects';
import { deleteUnusedFiles, whenOnlyTab } from './unused-files';
import { keepUpgradeBackup, listUpgradeBackups, upgradeBackupFile } from './upgrade-backup';
import { makeUserSettings } from './user-settings';

/** What the storage part works with. `channelName` is usually `storageName(location.href)`. */
export type ProjectStorageParts = {
  database: Database;
  program: Program;
  source: ProjectSource;
  channelName: string;
  appVersion: string;
  onOpenElsewhere: (projectId: string) => void;
  onOpenOnlyHere: () => void;
  // A project deleted for good is told to plugins as `app.projectDeleted`.
  messages: Pick<Kernel['messages'], 'send'>;
  // The plugins' keepers, asked for each time, as plugins come and go: they run before Replace.
  replaceKeepers: () => readonly ReplaceKeeper[];
  // The blocks a new project starts with, asked for each time, as the plugins that are on change. With none it starts empty.
  firstBlocks?: () => FirstBlocks | undefined;
};

/** Everything My Projects, the app menu and the update prompt need from browser storage. */
export type ProjectStorage = DeletedProjectActions & {
  appStorage: AppStorage;
  listProjects(): Promise<ProjectSummary[]>;
  /** Opens the project the page's address names, if it is stored; else the last opened one, or a new one if
      none is stored. One that can't be opened stays stored, and the next one opens; the answer says why.
      Call it once at start. */
  openLastProject(idInAddress?: string): Promise<ProjectFileProblem | undefined>;
  openProject(id: string): Promise<OpenProblem[]>;
  /** Opens a new project with its first blocks. A blank open project becomes it, so none is left behind. */
  newProject(): Promise<void>;
  /** Gives an untouched open project the first blocks for the plugins that are on now, as after a preset is picked. */
  giveFirstBlocks(): Promise<void>;
  renameProject(id: string, title: string): Promise<void>;
  /** Moves a project to the deleted ones, where it can be restored for 30 days. */
  deleteProject(id: string): Promise<void>;
  saveToFile(untitled: string): Promise<{ fileName: string; bytes: Uint8Array }>;
  /** Whether the open project is stored now. */
  readSaveState(): SaveState;
  /** The open project's save file, the same bytes Save writes, for `api.files.saveFile`. */
  saveFile(): Promise<Uint8Array>;
  /** Reads save file bytes without opening them, for `api.files.readFile`. */
  readFile(bytes: Uint8Array): Promise<ReadFileResult>;
  /** Opens project text as its own entry with a new id, for `api.files.openAsNew`. */
  openAsNew(projectText: string): Promise<void>;
  /** Opens project text in place of the open project, as Replace does, for `api.files.replaceOpen`. */
  replaceOpen(projectText: string): Promise<void>;
  /** Opens a save file in place of the open project, which keeps its card in My Projects. */
  openFromFile(bytes: Uint8Array): Promise<OpenProblem[]>;
  /** The device file a project was opened from or saved to, so Save can write back to it. */
  fileHandleOf(id: string): Promise<FileSystemFileHandle | undefined>;
  keepFileHandle(id: string, handle: FileSystemFileHandle): Promise<void>;
  /** Opens a copy of an example in place of the open project, with its asset files, so the example never changes. */
  openExample(projectText: string, readAssetFile: ReadAssetFile): Promise<OpenProblem[]>;
  /** The project open now, so opening another asks "Replace or merge?" only when it has blocks. */
  currentProject(): Project;
  /** True when the open project has nothing the user made in it yet: at most its first blocks. */
  isCurrentBlank(): boolean;
  /** True when a plugin keeps a copy before Replace, like a save point. Without one, the old project goes to Recently deleted. */
  hasReplaceKeeper(): boolean;
  /** These add another project's blocks and files to the open one at `at`, as one edit step. */
  mergeProject(id: string, at: Position): Promise<OpenProblem[]>;
  mergeFromFile(bytes: Uint8Array, at: Position): Promise<OpenProblem[]>;
  mergeExample(
    projectText: string,
    readAssetFile: ReadAssetFile,
    at: Position,
  ): Promise<OpenProblem[]>;
  exportAll(): Promise<Uint8Array>;
  /** Adds a backup's projects and settings, and gives back the settings it stored, by name. */
  importBackup(bytes: Uint8Array, choose: ChooseForSameProject): Promise<PlainObject>;
  /** The ids of the projects that have a backup from before an upgrade. */
  listUpgradeBackups(): Promise<Set<string>>;
  /** A project's backup from before its upgrade, as a save file to download. */
  upgradeBackupFile(id: string, untitled: string): Promise<{ fileName: string; bytes: Uint8Array }>;
  /** Deletes projects deleted long ago, then stored files nothing uses any more, if this is the only tab of the app. Call it once, after the last project opens. */
  cleanUp(): Promise<void>;
  /** Hashes of the assets stored in this browser, for `pasteFragment`. */
  storedAssetHashes(): Promise<Set<string>>;
  /** Saves any waiting change now, and rejects if it can't be saved: before a reload. */
  flush(): Promise<void>;
  /** The same, but a full disk only shows as the save state: before a plugin rebuild, which keeps the project open. */
  saveInBackground(): Promise<void>;
  /** A stored project as a save file, without opening it. */
  storedProjectFile(id: string, untitled: string): Promise<{ fileName: string; bytes: Uint8Array }>;
  duplicateProject(id: string, title: string): Promise<void>;
  /** A stored project read without opening it, for its picture on Home; undefined if it can't be read. */
  readStoredProject(id: string): Promise<Project | undefined>;
};

async function openStored(running: Running, id: string): Promise<OpenProblem[]> {
  const text = await store.readProjectText(running.database, id);
  if (text === undefined) throw new Error(`Project ${id} is not stored`);
  const problems = await openText(running, text);
  await keepUpgradeBackup(running.database, text, running.program.read());
  return problems;
}

// The waiting changes are saved before the stored text is read, so opening the open project again keeps them.
async function openProject(running: Running, id: string): Promise<OpenProblem[]> {
  await running.autosave.flush();
  return openStored(running, id);
}

// Opens the first of these that can be opened, or else a new project. Gives back why the first refused one was refused.
async function openFirstThatCan(
  running: Running,
  projects: readonly ProjectSummary[],
): Promise<ProjectFileProblem | undefined> {
  let problem: ProjectFileProblem | undefined;
  for (const { id } of projects) {
    try {
      await openProject(running, id);
      return problem;
    } catch (error) {
      if (!(error instanceof ProjectFileError)) throw error;
      problem ??= error.problem;
    }
  }
  await makeNewProject(running);
  return problem;
}

// The project the address names, else the last opened one if it is still stored, else the last changed one, else a new one.
async function openLastProject(
  running: Running,
  idInAddress?: string,
): Promise<ProjectFileProblem | undefined> {
  await running.copies.store(running.database);
  const lastOpened = await running.database.read('appState', LAST_PROJECT_KEY);
  const projects = await store.listProjects(running.database);
  const named = projects.filter((project) => project.id === idInAddress);
  const last = projects.filter((project) => project.id === lastOpened);
  return openFirstThatCan(running, [...named, ...last, ...projects]);
}

// A new name for the open project that can't be stored now shows as "Not saved", and is tried again.
async function renameProject(running: Running, id: string, title: string): Promise<void> {
  if (running.program.read().id !== id) {
    await store.renameStoredProject(running.database, id, title);
    return;
  }
  running.program.setTitle(title);
  await unlessDiskFull(running.autosave.saveAll());
}

// Another project opens first, so a waiting autosave can't bring the deleted one back. Its newest change is saved if
// there is room for it, but a full disk never stops deleting, as that is what makes room.
async function deleteProject(running: Running, id: string): Promise<void> {
  const open = running.program.read();
  if (open.id === id) {
    const isBlank = isOpenProjectBlank(running.program);
    await running.autosave.saveInBackground();
    running.autosave.dropWaitingChange();
    const projects = await store.listProjects(running.database);
    await openFirstThatCan(
      running,
      projects.filter((project) => project.id !== id),
    );
    // Leaving a blank project has deleted it already, and told the plugins.
    if (isBlank) return;
  }
  await moveToDeleted(running.database, id);
}

function saveFile(running: Running): Promise<Uint8Array> {
  const project = running.program.read();
  return makeSaveFile(running.database, saveProjectText(running), project.assets);
}

async function saveToFile(running: Running, untitled: string) {
  const bytes = await saveFile(running);
  return { fileName: fileNameFor(running.program.read().title, untitled, 'rbs'), bytes };
}

// Opening a file puts it into the open project, with its asset files, so My Projects keeps one card.
function openFromFile(running: Running, bytes: Uint8Array): Promise<OpenProblem[]> {
  const contents = readSaveFile(bytes);
  return replaceOpenProject(running, contents.projectText, contents.assetFiles);
}

// A copy goes into the open project, so the example itself never changes. The copy is changed today.
async function openExample(
  running: Running,
  projectText: string,
  readAssetFile: ReadAssetFile,
): Promise<OpenProblem[]> {
  const copyText = store.withField(projectText, 'modified', new Date().toISOString());
  const files = await readExampleAssets(store.assetsOf(copyText), readAssetFile);
  return replaceOpenProject(running, copyText, files);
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
): Promise<PlainObject> {
  await running.autosave.flush();
  const { projectIds, settings } = await importBackup(running.database, bytes, choose);
  const openId = running.program.read().id;
  if (projectIds.includes(openId)) await openStored(running, openId);
  return settings;
}

async function cleanUp(running: Running): Promise<void> {
  await deleteOldDeletedProjects(running);
  await whenOnlyTab(running.channelName, () =>
    deleteUnusedFiles(running.database, () => running.program.read()),
  );
}

// Saves the waiting changes. If the disk is full they are only in memory, so the open project's text is given back.
async function saveOrGiveText(running: Running): Promise<UnsavedProject | undefined> {
  try {
    await running.autosave.flush();
    return undefined;
  } catch (error) {
    if (!isQuotaError(error)) throw error;
    return { id: running.program.read().id, text: saveProjectText(running) };
  }
}

// The open project's waiting changes are saved first, so its stored copy is up to date.
function makeStoredActions(running: Running) {
  return {
    storedProjectFile: async (id: string, untitled: string) => {
      const unsaved = await saveOrGiveText(running);
      if (unsaved?.id === id) return saveToFile(running, untitled);
      return storedProjectFile(running.database, id, untitled);
    },
    duplicateProject: async (id: string, title: string) => {
      await running.autosave.flush();
      await duplicateStoredProject(running.database, id, title);
    },
    readStoredProject: (id: string) => readStoredProject(running.database, id),
  };
}

// Saving to and opening from save files, and the device files they were opened from.
function makeFileActions(running: Running) {
  return {
    saveToFile: (untitled: string) => saveToFile(running, untitled),
    saveFile: () => saveFile(running),
    readFile: (bytes: Uint8Array) => readFileWithoutOpening(running, bytes),
    openAsNew: async (projectText: string) => {
      const text = store.withField(projectText, 'id', newProjectId());
      await openAsNewEntry(running, text, new Map());
    },
    replaceOpen: async (projectText: string) => {
      await replaceOpenProject(running, projectText, new Map());
    },
    openFromFile: (bytes: Uint8Array) => openFromFile(running, bytes),
    fileHandleOf: (id: string) => fileHandleOf(running.database, id),
    keepFileHandle: (id: string, handle: FileSystemFileHandle) =>
      keepFileHandle(running.database, id, handle),
  };
}

// Starts autosave, and hears and tells other tabs what is saved.
function startRunning(parts: ProjectStorageParts): Running {
  const copies = makeLastMomentCopies(parts.channelName);
  const autosave = startAutosave({ ...parts, copies });
  const otherTabs = watchOtherTabs(parts.channelName, {
    onOpenElsewhere: parts.onOpenElsewhere,
    onOpenOnlyHere: parts.onOpenOnlyHere,
    // A tab in the background may be playing, so it waits until the user comes back to it.
    onSavedElsewhere: () => {
      if (document.hasFocus()) void catchUp(running);
    },
  });
  const running: Running = { ...parts, autosave, otherTabs, copies };
  autosave.onSaveState((state) => {
    if (state === 'saved') otherTabs.tellSaved(parts.program.read().id);
  });
  catchUpOnReturn(running);
  return running;
}

/** Starts autosave and the other-tab warning, and gives back the storage part's actions. */
export function startProjectStorage(parts: ProjectStorageParts): ProjectStorage {
  const running = startRunning(parts);
  const { autosave } = running;
  return {
    appStorage: {
      ...makeUserSettings(parts.database),
      onSaveState: (listener) => autosave.onSaveState(listener),
    },
    listProjects: () => store.listProjects(parts.database),
    openLastProject: (idInAddress) => openLastProject(running, idInAddress),
    openProject: (id) => openProject(running, id),
    newProject: () => newProject(running),
    giveFirstBlocks: () => giveFirstBlocks(running),
    renameProject: (id, title) => renameProject(running, id, title),
    deleteProject: (id) => deleteProject(running, id),
    ...makeFileActions(running),
    openExample: (projectText, readAssetFile) => openExample(running, projectText, readAssetFile),
    currentProject: () => parts.program.read(),
    isCurrentBlank: () => isOpenProjectBlank(parts.program),
    hasReplaceKeeper: () => parts.replaceKeepers().length > 0,
    readSaveState: () => autosave.readSaveState(),
    mergeProject: (id, at) => mergeProject(parts, id, at),
    mergeFromFile: (bytes, at) => mergeFromFile(parts, bytes, at),
    mergeExample: (projectText, readAssetFile, at) =>
      mergeExample(parts, projectText, readAssetFile, at),
    exportAll: async () => exportAll(parts.database, await saveOrGiveText(running)),
    importBackup: (bytes, choose) => importBackupOver(running, bytes, choose),
    listUpgradeBackups: () => listUpgradeBackups(parts.database),
    upgradeBackupFile: (id, untitled) => upgradeBackupFile(parts.database, id, untitled),
    cleanUp: () => cleanUp(running),
    storedAssetHashes: () => listBlobHashes(parts.database),
    flush: () => autosave.flush(),
    saveInBackground: () => autosave.saveInBackground(),
    ...makeStoredActions(running),
    ...makeDeletedProjectActions(running),
  };
}
