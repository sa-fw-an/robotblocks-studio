import { useId } from 'react';
import type { ChangeEvent } from 'react';
import type { OpenProblem } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadFile } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { Icon } from '../window/icons';
import type { ChooseForSameProject } from './project-files';
import { ProjectRow } from './project-row';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';
import { SameProjectQuestion } from './same-project-question';
import { useMyProjects } from './use-my-projects';

export type MyProjectsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  /** Called after a project opens or a new one starts, with what the open check found (05 §6). */
  onOpened: (problems: OpenProblem[]) => void;
};

// Reads the picked file and clears the input, so picking the same file again still counts.
async function readPickedFile(
  event: ChangeEvent<HTMLInputElement>,
): Promise<Uint8Array | undefined> {
  const file = event.target.files?.[0];
  event.target.value = '';
  return file === undefined ? undefined : new Uint8Array(await file.arrayBuffer());
}

function FileButton(props: {
  label: string;
  accept: string;
  onBytes: (bytes: Uint8Array) => Promise<void>;
}) {
  async function onChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const bytes = await readPickedFile(event);
    if (bytes !== undefined) await props.onBytes(bytes);
  }
  return (
    <label>
      {props.label}
      <input type="file" accept={props.accept} onChange={(event) => void onChange(event)} />
    </label>
  );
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
    <div>
      <button type="button" className="rbs-with-icon" onClick={() => void exportEverything()}>
        <Icon name="download" />
        {findText('storage.exportAll')}
      </button>
      <FileButton
        label={findText('storage.importBackup')}
        accept=".zip"
        onBytes={(bytes) => props.attempt(() => storage.importBackup(bytes, props.choose))}
      />
    </div>
  );
}

function ProjectList(props: {
  projects: ProjectSummary[];
  findText: FindText;
  storage: ProjectStorage;
  attempt: Attempt;
  openAndReport: (open: () => Promise<OpenProblem[]>) => Promise<void>;
}) {
  const { storage, attempt } = props;
  if (props.projects.length === 0) {
    return <EmptyState icon="folder" words={props.findText('storage.noProjects')} />;
  }
  return (
    <ul>
      {props.projects.map((project) => (
        <ProjectRow
          key={project.id}
          project={project}
          findText={props.findText}
          onOpen={() => void props.openAndReport(() => storage.openProject(project.id))}
          onRename={(title) => void attempt(() => storage.renameProject(project.id, title))}
          onDelete={() => void attempt(() => storage.deleteProject(project.id))}
        />
      ))}
    </ul>
  );
}

// A new project counts as opened too, so whoever showed My Projects can close it.
function openingActions({ storage, onOpened }: MyProjectsProps, attempt: Attempt) {
  return {
    openAndReport: (open: () => Promise<OpenProblem[]>) =>
      attempt(async () => {
        onOpened(await open());
      }),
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
  const { projects, pendingChoice, problemText, choose, attempt } = useMyProjects(props);
  const { openAndReport, startNewProject } = openingActions(props, attempt);
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{findText('storage.myProjects')}</h2>
      <button type="button" className="rbs-with-icon" onClick={() => void startNewProject()}>
        <Icon name="newFile" />
        {findText('storage.newProject')}
      </button>
      <FileButton
        label={findText('storage.openFile')}
        accept=".rbs,.json"
        onBytes={(bytes) => openAndReport(() => storage.openFromFile(bytes, choose))}
      />
      <p>{problemText}</p>
      <ProjectList
        projects={projects}
        findText={findText}
        storage={storage}
        attempt={attempt}
        openAndReport={openAndReport}
      />
      <BackupButtons storage={storage} findText={findText} attempt={attempt} choose={choose} />
      {pendingChoice !== undefined && (
        <SameProjectQuestion
          title={pendingChoice.title}
          findText={findText}
          onAnswer={pendingChoice.answer}
        />
      )}
    </section>
  );
}
