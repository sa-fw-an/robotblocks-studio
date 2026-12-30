import './my-projects.css';
import { useRef } from 'react';
import type { Position } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import { listFileOpeners } from '@rbs/kernel';
import type { Registry } from '@rbs/kernel';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { downloadFile, Icon } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { EmptyState } from '../window/EmptyState';
import type { OpenReport } from '../window/open-report';
import { FileButton } from '../window/FileButton';
import type { UserSettings } from '../window/user-settings';
import { checkBackup } from './backup';
import type { ChooseForSameProject } from './project-files';
import { makeAnyFileOpening, openAnyFile } from './open-any-file';
import { openAsChosen } from './open-choice';
import type { OpenChoice } from './open-choice';
import { findFilePickers } from './file-pickers';
import { listOpenEndings, pickFileToOpen } from './pick-file';
import type { PickedFile } from './pick-file';
import { ProjectRow } from './project-row';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';
import { RecentlyDeleted } from './recently-deleted';
import { useMyProjects } from './use-my-projects';
import type { ListedProjects } from './use-my-projects';
import { useOpening } from './use-opening';

export type MyProjectsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Called after a project opens, merges or a new one starts, with what the open check found. */
  onOpened: (problems: OpenProblem[]) => void;
  /** Where a merged project's blocks go: beside the open project's blocks, not on them. */
  mergeSpot: () => Position;
  /** The plugins' file openers, for files that aren't our projects. */
  registry: Pick<Registry, 'fileOpeners'>;
  /** Where the file openers' own lines are shown. */
  openReport: Pick<OpenReport, 'showPluginLines'>;
  /** Says how many projects a backup brought. */
  notifications: Pick<NotificationStore, 'notify'>;
  /** Hears of the settings a backup brings. */
  userSettings: Pick<UserSettings, 'change'>;
};

async function readBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

type Attempt = (action: () => Promise<void>) => Promise<void>;

type BackupParts = Pick<
  MyProjectsProps,
  'storage' | 'findText' | 'userSettings' | 'notifications'
> & { choose: ChooseForSameProject };

async function importEverything(parts: BackupParts, file: File): Promise<void> {
  const added = await parts.storage.importBackup(await readBytes(file), parts.choose);
  // The running app keeps its settings in memory, so they are changed there too.
  for (const [name, value] of Object.entries(added.settings)) {
    await parts.userSettings.change(name, value);
  }
  const words = parts.findText('storage.backupImported');
  parts.notifications.notify({
    kind: 'success',
    words: fillWords(words, { count: added.projectIds.length }),
  });
}

function BackupButtons(props: BackupParts & { attempt: Attempt }) {
  const { storage, findText } = props;
  async function exportEverything(): Promise<void> {
    const backup = await storage.exportAll();
    downloadFile(findText('storage.backupFileName'), backup, 'application/zip');
    // Said now, not on the day the backup is needed.
    checkBackup(backup);
  }
  return (
    <div className="rbs-my-projects-actions is-backup">
      <button
        type="button"
        className="rbs-with-icon"
        onClick={() => void props.attempt(exportEverything)}
      >
        <Icon name="download" />
        {findText('storage.exportAll')}
      </button>
      <FileButton
        label={findText('storage.importBackup')}
        icon="upload"
        accept=".zip"
        onFile={(file) => void props.attempt(() => importEverything(props, file))}
      />
    </div>
  );
}

// The project as it was before an upgrade, as a save file, so it can still open in an older app.
async function downloadOldVersion(storage: ProjectStorage, findText: FindText, id: string) {
  const file = await storage.upgradeBackupFile(id, findText('storage.untitled'));
  downloadFile(file.fileName, file.bytes, 'application/zip');
}

async function deleteAndSay(
  { storage, findText, announcer }: Pick<MyProjectsProps, 'storage' | 'findText' | 'announcer'>,
  project: ProjectSummary,
): Promise<void> {
  await storage.deleteProject(project.id);
  const title = project.title || findText('window.untitled');
  announcer.announce(fillWords(findText('storage.recentlyDeleted.moved'), { title }));
}

function ProjectList(props: {
  listed: ListedProjects;
  findText: FindText;
  storage: ProjectStorage;
  announcer: Pick<Announcer, 'announce'>;
  attempt: Attempt;
  openRow: (project: ProjectSummary) => Promise<void>;
}) {
  const { storage, attempt, findText } = props;
  const { projects, backupIds } = props.listed;
  const list = useRef<HTMLUListElement>(null);
  async function deleteProject(project: ProjectSummary): Promise<void> {
    await attempt(() => deleteAndSay(props, project));
    // The deleted row had the focus, so the list takes it.
    list.current?.focus();
  }
  if (projects.length === 0) {
    return <EmptyState icon="folder" words={findText('storage.noProjects')} />;
  }
  return (
    <ul ref={list} tabIndex={-1} className="rbs-project-list">
      {projects.map((project) => (
        <ProjectRow
          key={project.id}
          project={project}
          findText={findText}
          onOpen={() => void props.openRow(project)}
          onRename={(title) => void attempt(() => storage.renameProject(project.id, title))}
          onDelete={() => void deleteProject(project)}
          onDownloadOldVersion={
            backupIds.has(project.id)
              ? () => void attempt(() => downloadOldVersion(storage, findText, project.id))
              : undefined
          }
        />
      ))}
    </ul>
  );
}

type Asking = {
  props: MyProjectsProps;
  askHowToOpen: (title: string) => Promise<OpenChoice | undefined>;
};

// The open project merged into itself would only copy its blocks, so it just opens again.
async function openStored({ props, askHowToOpen }: Asking, project: ProjectSummary) {
  const { storage } = props;
  const isOpen = project.id === storage.currentProject().id;
  const choice = isOpen ? 'replace' : await askHowToOpen(project.title);
  const ways = {
    replace: () => storage.openProject(project.id),
    merge: (at: Position) => storage.mergeProject(project.id, at),
  };
  return openAsChosen(choice, ways, props.mergeSpot);
}

type OpenFileButtonProps = {
  findText: FindText;
  endings: readonly string[];
  open: (picked: PickedFile) => void;
};

// Where the browser has file pickers, the picker keeps the file, so Save can write back to it.
function OpenFileButton({ findText, endings, open }: OpenFileButtonProps) {
  const label = findText('storage.openFile');
  async function pick(): Promise<void> {
    const picked = await pickFileToOpen(findText('storage.openableFiles'), endings);
    if (picked !== undefined) open(picked);
  }
  if (findFilePickers() !== undefined) {
    return (
      <button type="button" className="rbs-with-icon" onClick={() => void pick()}>
        <Icon name="upload" />
        {label}
      </button>
    );
  }
  return (
    <FileButton
      label={label}
      icon="upload"
      accept={endings.join(',')}
      onFile={(file) => {
        open({ file, handle: undefined });
      }}
    />
  );
}

// A new project, or a file a plugin showed itself, counts as opened too, so whoever showed My Projects can close it.
// Cancel opens nothing.
function openingActions(asking: Asking, attempt: Attempt) {
  const { storage, onOpened } = asking.props;
  const openAndReport = (open: () => Promise<OpenProblem[] | undefined>) =>
    attempt(async () => {
      const problems = await open();
      if (problems !== undefined) onOpened(problems);
    });
  return {
    openRow: (project: ProjectSummary) => openAndReport(() => openStored(asking, project)),
    openFile: (picked: PickedFile) =>
      openAndReport(() =>
        openAnyFile(makeAnyFileOpening(asking.props, asking.askHowToOpen), picked),
      ),
    startNewProject: () =>
      attempt(async () => {
        await storage.newProject();
        onOpened([]);
      }),
  };
}

/** The My Projects screen: projects stored in this browser, with new, open, rename, delete and backups. */
export function MyProjects(props: MyProjectsProps) {
  const { storage, findText } = props;
  const { listed, problemText, attempt } = useMyProjects(props);
  const { askHowToOpen, choose, dialogs } = useOpening(storage, findText);
  const { openRow, openFile, startNewProject } = openingActions({ props, askHowToOpen }, attempt);
  // The dialog around it shows the title, so the area is named but has no second heading.
  return (
    <section className="rbs-my-projects" aria-label={findText('storage.myProjects')}>
      <div className="rbs-my-projects-actions">
        <button type="button" className="rbs-with-icon" onClick={() => void startNewProject()}>
          <Icon name="newFile" />
          {findText('storage.newProject')}
        </button>
        <OpenFileButton
          findText={findText}
          endings={listOpenEndings(listFileOpeners(props.registry))}
          open={(picked) => void openFile(picked)}
        />
      </div>
      {problemText !== '' && <p className="rbs-my-projects-problem">{problemText}</p>}
      <ProjectList
        listed={listed}
        findText={findText}
        storage={storage}
        announcer={props.announcer}
        attempt={attempt}
        openRow={openRow}
      />
      <RecentlyDeleted
        deleted={listed.deleted}
        storage={storage}
        findText={findText}
        announcer={props.announcer}
        attempt={attempt}
      />
      <BackupButtons {...props} attempt={attempt} choose={choose} />
      {dialogs}
    </section>
  );
}
