import './my-projects.css';
import type { Position } from '@rbs/plugin-api';
import type { OpenProblem } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadFile, Icon } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { FileButton } from '../window/FileButton';
import type { ChooseForSameProject } from './project-files';
import { OpenChoiceQuestion, openAsChosen, openProjectFile, useOpenChoice } from './open-choice';
import type { OpenChoice } from './open-choice';
import { findFilePickers } from './file-pickers';
import { PROJECT_FILE_TYPES, pickProjectFile } from './pick-file';
import type { PickedFile } from './pick-file';
import { ProjectRow } from './project-row';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';
import { SameProjectQuestion } from './same-project-question';
import { useMyProjects } from './use-my-projects';
import type { ListedProjects } from './use-my-projects';

export type MyProjectsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Called after a project opens, merges or a new one starts, with what the open check found (05 §6). */
  onOpened: (problems: OpenProblem[]) => void;
  /** Where a merged project's blocks go: beside the open project's blocks, not on them. */
  mergeSpot: () => Position;
};

async function readBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

type Attempt = (action: () => Promise<void>) => Promise<void>;

function BackupButtons(props: {
  storage: ProjectStorage;
  findText: FindText;
  attempt: Attempt;
  choose: ChooseForSameProject;
}) {
  const { storage, findText } = props;
  async function exportEverything(): Promise<void> {
    downloadFile(findText('storage.backupFileName'), await storage.exportAll(), 'application/zip');
  }
  return (
    <div className="rbs-my-projects-actions is-backup">
      <button type="button" className="rbs-with-icon" onClick={() => void exportEverything()}>
        <Icon name="download" />
        {findText('storage.exportAll')}
      </button>
      <FileButton
        label={findText('storage.importBackup')}
        icon="upload"
        accept=".zip"
        onFile={(file) =>
          void props.attempt(async () => {
            await storage.importBackup(await readBytes(file), props.choose);
          })
        }
      />
    </div>
  );
}

// The project as it was before an upgrade, as a save file, so it can still open in an older app (05 §8.1).
async function downloadOldVersion(storage: ProjectStorage, findText: FindText, id: string) {
  const file = await storage.upgradeBackupFile(id, findText('storage.untitled'));
  downloadFile(file.fileName, file.bytes, 'application/zip');
}

function ProjectList(props: {
  listed: ListedProjects;
  findText: FindText;
  storage: ProjectStorage;
  attempt: Attempt;
  openRow: (project: ProjectSummary) => Promise<void>;
}) {
  const { storage, attempt, findText } = props;
  const { projects, backupIds } = props.listed;
  if (projects.length === 0) {
    return <EmptyState icon="folder" words={findText('storage.noProjects')} />;
  }
  return (
    <ul className="rbs-project-list">
      {projects.map((project) => (
        <ProjectRow
          key={project.id}
          project={project}
          findText={findText}
          onOpen={() => void props.openRow(project)}
          onRename={(title) => void attempt(() => storage.renameProject(project.id, title))}
          onDelete={() => void attempt(() => storage.deleteProject(project.id))}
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

// Where the browser has file pickers, the picker keeps the file, so Save can write back to it (10 §8).
function OpenFileButton(props: { findText: FindText; open: (picked: PickedFile) => void }) {
  const { findText, open } = props;
  const label = findText('storage.openFile');
  async function pick(): Promise<void> {
    const picked = await pickProjectFile(findText('storage.fileType'));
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
      accept={PROJECT_FILE_TYPES}
      onFile={(file) => {
        open({ file, handle: undefined });
      }}
    />
  );
}

// A new project counts as opened too, so whoever showed My Projects can close it. Cancel opens nothing.
function openingActions(asking: Asking, attempt: Attempt) {
  const { storage, onOpened } = asking.props;
  const openAndReport = (open: () => Promise<OpenProblem[] | undefined>) =>
    attempt(async () => {
      const problems = await open();
      if (problems !== undefined) onOpened(problems);
    });
  return {
    openRow: (project: ProjectSummary) => openAndReport(() => openStored(asking, project)),
    openFile: (picked: PickedFile, choose: ChooseForSameProject) =>
      openAndReport(() =>
        openProjectFile(
          { storage, askHowToOpen: asking.askHowToOpen, mergeSpot: asking.props.mergeSpot },
          picked,
          choose,
        ),
      ),
    startNewProject: () =>
      attempt(async () => {
        await storage.newProject();
        onOpened([]);
      }),
  };
}

/** The My Projects screen: projects stored in this browser, with new, open, rename, delete and backups (09 §5, 05 §11.2). */
export function MyProjects(props: MyProjectsProps) {
  const { storage, findText } = props;
  const { listed, pendingChoice, problemText, choose, attempt } = useMyProjects(props);
  const { question, askHowToOpen } = useOpenChoice(storage);
  const { openRow, openFile, startNewProject } = openingActions({ props, askHowToOpen }, attempt);
  // The dialog around it shows the title, so the area is named but has no second heading.
  return (
    <section className="rbs-my-projects" aria-label={findText('storage.myProjects')}>
      <div className="rbs-my-projects-actions">
        <button type="button" className="rbs-with-icon" onClick={() => void startNewProject()}>
          <Icon name="newFile" />
          {findText('storage.newProject')}
        </button>
        <OpenFileButton findText={findText} open={(picked) => void openFile(picked, choose)} />
      </div>
      {problemText !== '' && <p className="rbs-my-projects-problem">{problemText}</p>}
      <ProjectList
        listed={listed}
        findText={findText}
        storage={storage}
        attempt={attempt}
        openRow={openRow}
      />
      <BackupButtons storage={storage} findText={findText} attempt={attempt} choose={choose} />
      {pendingChoice !== undefined && (
        <SameProjectQuestion
          title={pendingChoice.title}
          findText={findText}
          onAnswer={pendingChoice.answer}
        />
      )}
      {question !== undefined && <OpenChoiceQuestion question={question} findText={findText} />}
    </section>
  );
}
