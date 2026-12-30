import type { Project } from '@rbs/plugin-api';
import type { AssetFiles, OpenProblem } from '@rbs/program';
import { hasToolWork } from '../tools/tool-work';
import { blobWrites } from './asset-blobs';
import type { Autosave } from './autosave';
import { forgetLeftBlankProject, isOpenProjectBlank, isStoredCopyBlank } from './blank-project';
import { deletedCopyWrites } from './deleted-projects';
import { unlessDiskFull } from './disk-full';
import type { LastMomentCopies } from './last-moment-copy';
import type { OtherTabs } from './other-tabs';
import { newProjectId } from './project-files';
import * as store from './project-store';
import type { ProjectStorageParts } from './project-storage';

/** The storage part's parts once it runs: what it was given, autosave and the other-tab warning. */
export type Running = ProjectStorageParts & {
  autosave: Autosave;
  otherTabs: OtherTabs;
  copies: LastMomentCopies;
};

/** Where the id of the last opened project is kept, so the app opens it again next time. */
export const LAST_PROJECT_KEY = 'lastProject';

/** The open project as project file text. Every save says which version of the app saved it. */
export function saveProjectText(running: Running): string {
  running.program.setAppVersion(running.appVersion);
  return running.program.save();
}

type Opened = { left: Project; isLeftBlank: boolean; problems: OpenProblem[] };

// Anything waiting for the old project is saved first.
async function showText(running: Running, projectText: string): Promise<Opened> {
  await running.autosave.flush();
  const left = running.program.read();
  const isLeftBlank = isOpenProjectBlank(running.program);
  const problems = running.program.open(projectText);
  running.otherTabs.announce(running.program.read().id);
  return { left, isLeftBlank, problems };
}

// The next start opens this project again, and a blank one left behind goes.
async function rememberOpened(running: Running, { left, isLeftBlank }: Opened): Promise<void> {
  const { id } = running.program.read();
  await running.database.write([{ store: 'appState', key: LAST_PROJECT_KEY, value: id }]);
  if (isLeftBlank) await forgetLeftBlankProject(running, left, id);
}

/** Opens stored project text in place of the open project. */
export async function openText(running: Running, projectText: string): Promise<OpenProblem[]> {
  const opened = await showText(running, projectText);
  await unlessDiskFull(rememberOpened(running, opened));
  return opened.problems;
}

// The project shows already, so a full disk doesn't stop it: it shows as "Not saved", and is tried again.
async function storeOpened(running: Running, opened: Opened): Promise<void> {
  await running.autosave.saveAll();
  await rememberOpened(running, opened);
}

/** Stores a project's files, then opens it and stores it as its own entry in My Projects.
    The files go first, so the editor's thumbnails find them as soon as the project shows. */
export async function openAsNewEntry(
  running: Running,
  projectText: string,
  assetFiles: AssetFiles,
): Promise<OpenProblem[]> {
  await running.database.write(await blobWrites(store.assetsOf(projectText), assetFiles));
  const opened = await showText(running, projectText);
  await unlessDiskFull(storeOpened(running, opened));
  return opened.problems;
}

// True once a plugin has kept a copy of the open project. Each keeper finishes before the next one starts.
async function isKeptByPlugin(running: Running, title: string): Promise<boolean> {
  let isKept = false;
  for (const keep of running.replaceKeepers()) {
    const [answer] = await Promise.allSettled([keep({ title })]);
    if (answer.status === 'fulfilled') isKept = true;
  }
  return isKept;
}

// A title alone is not worth a copy, but a tool's work is, also in a project with no blocks yet.
function hasWork(program: Running['program']): boolean {
  const { stacks, assets } = program.read();
  if (isOpenProjectBlank(program)) return false;
  return stacks.length > 0 || assets.length > 0 || hasToolWork(program.read());
}

// With no plugin's copy, the old project goes to Recently deleted.
async function keepOldProject(running: Running, title: string): Promise<void> {
  if (!hasWork(running.program) || (await isKeptByPlugin(running, title))) return;
  await running.database.write(deletedCopyWrites(saveProjectText(running)));
}

/** Puts another project into the open one: its blocks, files, title and last change, under the open project's
    id and creation date, so My Projects keeps one card for it. The old one is kept first: by the plugins' keepers, like
    a save point, or else in Recently deleted. `app.projectReplaced` tells plugins once it is done. The old device
    file is forgotten: Save writes to it only if it is opened again. */
export async function replaceOpenProject(
  running: Running,
  projectText: string,
  assetFiles: AssetFiles,
): Promise<OpenProblem[]> {
  // Checked before anything changes: a file that can't open throws here, and the open project keeps its file.
  running.program.check(projectText);
  await running.autosave.flush();
  const openId = running.program.read().id;
  const isBlankHere = isOpenProjectBlank(running.program);
  // Another tab has saved work into the project that is still blank here, so this one gets its own entry.
  if (isBlankHere && !(await isStoredCopyBlank(running.database, openId))) {
    return openAsNewEntry(running, store.withField(projectText, 'id', newProjectId()), assetFiles);
  }
  const title = store.summaryOf(projectText)?.title ?? '';
  await keepOldProject(running, title);
  const open = running.program.read();
  const withId = store.withField(projectText, 'id', open.id);
  const intoOpen = store.withField(withId, 'created', open.created);
  await running.database.write([{ store: 'fileHandles', key: open.id, remove: true }]);
  try {
    return await openAsNewEntry(running, intoOpen, assetFiles);
  } finally {
    // Told even when storing fails after the project opened: the old one is gone from the screen by then.
    const isReplaced = running.program.read() !== open;
    if (isReplaced) running.messages.send('app.projectReplaced', { id: open.id });
  }
}
