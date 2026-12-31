import { useId, useState } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { shownTitle } from '../shown-title';
import { fillWords } from '../window/language-files';
import type { MenuItem } from '../menu';
import { MenuButton } from '../window/MenuButton';
import { DAYS_KEPT } from './deleted-projects';
import type { ProjectSummary } from './project-store';

export type ProjectRowProps = {
  project: ProjectSummary;
  findText: FindText;
  /** Given only for the project that is open, to mark it. */
  openWords: string | undefined;
  /** Not given for the open project itself. */
  onOpen: (() => void) | undefined;
  /** Adds the project's blocks to the open one. Not given for the open project itself. */
  onMerge: (() => void) | undefined;
  onRename: (title: string) => void;
  onDelete: () => void;
  /** Given only when the project has a backup from before an upgrade. */
  onDownloadOldVersion?: () => void;
};

type RowMode = 'normal' | 'renaming' | 'deleting';

/** Asks for a project's new title. Cancel, Escape and an empty box keep the title it has. */
export function RenameDialog(props: {
  title: string;
  findText: FindText;
  onDone: (newTitle?: string) => void;
}) {
  const { findText, onDone } = props;
  const fieldId = useId();
  const [typed, setTyped] = useState(props.title);
  return (
    <DialogBox
      role="dialog"
      title={findText('storage.rename')}
      confirm={{
        words: findText('storage.rename'),
        press: () => {
          const newTitle = typed.trim();
          onDone(newTitle === '' ? undefined : newTitle);
        },
      }}
      cancel={{
        words: findText('storage.cancel'),
        press: () => {
          onDone();
        },
      }}
    >
      <label htmlFor={fieldId}>{findText('storage.projectName')}</label>
      <input
        id={fieldId}
        value={typed}
        placeholder={findText('window.untitled')}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </DialogBox>
  );
}

/** Asks before a project is deleted. It is drawn in the error colour and Cancel takes the focus. */
export function DeleteDialog(props: {
  title: string;
  findText: FindText;
  onDone: (isDeleting: boolean) => void;
}) {
  return (
    <DialogBox
      role="alertdialog"
      title={props.title}
      isDestructive
      confirm={{
        words: props.findText('storage.delete'),
        press: () => {
          props.onDone(true);
        },
      }}
      cancel={{
        words: props.findText('storage.cancel'),
        press: () => {
          props.onDone(false);
        },
      }}
    >
      <p>{fillWords(props.findText('storage.deleteQuestion'), { days: DAYS_KEPT })}</p>
    </DialogBox>
  );
}

/** A button in a project's row. */
// Its name is its own word plus the project's title, like "Rename My song", for screen readers.
export function ActionButton(props: { label: string; titleId: string; onClick: () => void }) {
  const ownId = useId();
  return (
    <button
      type="button"
      id={ownId}
      aria-labelledby={`${ownId} ${props.titleId}`}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

function RowActions(props: {
  titleId: string;
  title: string;
  findText: FindText;
  onOpen: (() => void) | undefined;
  onMerge: (() => void) | undefined;
  onMode: (mode: RowMode) => void;
  onDownloadOldVersion?: () => void;
}) {
  const { titleId, findText, onOpen, onMerge, onMode, onDownloadOldVersion } = props;
  const moreItems: MenuItem[] = [];
  if (onMerge !== undefined) {
    moreItems.push({ words: findText('storage.mergeIn'), icon: 'plus', act: onMerge });
  }
  if (onDownloadOldVersion !== undefined) {
    const words = findText('storage.downloadOldVersion');
    moreItems.push({ words, icon: 'download', act: onDownloadOldVersion });
  }
  return (
    <span className="rbs-project-buttons">
      {onOpen !== undefined && (
        <ActionButton label={findText('storage.open')} titleId={titleId} onClick={onOpen} />
      )}
      <ActionButton
        label={findText('storage.rename')}
        titleId={titleId}
        onClick={() => {
          onMode('renaming');
        }}
      />
      <ActionButton
        label={findText('storage.delete')}
        titleId={titleId}
        onClick={() => {
          onMode('deleting');
        }}
      />
      {moreItems.length > 0 && (
        <MenuButton
          icon="more"
          label={fillWords(findText('window.start.projectMore'), { title: props.title })}
          items={moreItems}
        />
      )}
    </span>
  );
}

// The rename dialog or the delete question, while one of them is open.
function RowChange(props: {
  mode: RowMode;
  onMode: (mode: RowMode) => void;
  project: ProjectSummary;
  title: string;
  findText: FindText;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const { mode, project, title, findText, onRename, onDelete } = props;
  const setMode = props.onMode;
  return (
    <>
      {mode === 'renaming' && (
        <RenameDialog
          title={project.title}
          findText={findText}
          onDone={(newTitle) => {
            setMode('normal');
            if (newTitle !== undefined) onRename(newTitle);
          }}
        />
      )}
      {mode === 'deleting' && (
        <DeleteDialog
          title={title}
          findText={findText}
          onDone={(isDeleting) => {
            setMode('normal');
            if (isDeleting) onDelete();
          }}
        />
      )}
    </>
  );
}

// When the project last changed. A file can bring a time that can't be read, and then there is nothing to say.
function RowDetails({ modified, openWords }: { modified: string; openWords: string | undefined }) {
  const changed = new Date(modified);
  const hasTime = !Number.isNaN(changed.getTime());
  const when = { dateStyle: 'medium', timeStyle: 'short' } as const;
  const language = document.documentElement.lang || undefined;
  return (
    <span className="rbs-project-details">
      {openWords !== undefined && <span>{openWords}</span>}
      {hasTime && <time dateTime={modified}>{changed.toLocaleString(language, when)}</time>}
    </span>
  );
}

/** One project in My Projects, with its actions: open, rename and delete, and download its old version after an upgrade. */
export function ProjectRow(props: ProjectRowProps) {
  const { project, findText } = props;
  const [mode, setMode] = useState<RowMode>('normal');
  const titleId = useId();
  const title = shownTitle(project.title, findText);
  return (
    <li className="rbs-project-row" aria-current={props.openWords !== undefined || undefined}>
      <span className="rbs-project-words">
        <span id={titleId} className="rbs-project-title" dir="auto">
          {title}
        </span>{' '}
        <RowDetails modified={project.modified} openWords={props.openWords} />
      </span>
      <RowActions
        titleId={titleId}
        title={title}
        findText={findText}
        onMerge={props.onMerge}
        onOpen={props.onOpen}
        onMode={setMode}
        onDownloadOldVersion={props.onDownloadOldVersion}
      />
      <RowChange {...props} mode={mode} onMode={setMode} title={title} />
    </li>
  );
}
