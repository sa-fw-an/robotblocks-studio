import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSummary } from './project-store';

export type ProjectRowProps = {
  project: ProjectSummary;
  findText: FindText;
  onOpen: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
};

type RowMode = 'normal' | 'renaming' | 'deleting';

function RenameForm(props: {
  title: string;
  findText: FindText;
  onDone: (title?: string) => void;
}) {
  const [title, setTitle] = useState(props.title);
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Escape') props.onDone();
  }
  return (
    <form
      className="rbs-project-change"
      onSubmit={(event) => {
        event.preventDefault();
        props.onDone(title);
      }}
    >
      <label>
        {props.findText('storage.projectName')}
        <input
          value={title}
          autoFocus
          onChange={(event) => {
            setTitle(event.target.value);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      <button type="submit">{props.findText('storage.save')}</button>
      <button
        type="button"
        onClick={() => {
          props.onDone();
        }}
      >
        {props.findText('storage.cancel')}
      </button>
    </form>
  );
}

function DeleteQuestion(props: { findText: FindText; onDone: (isDeleting: boolean) => void }) {
  return (
    <div
      className="rbs-project-change"
      role="group"
      aria-label={props.findText('storage.deleteQuestion')}
    >
      <p>{props.findText('storage.deleteQuestion')}</p>
      <button
        type="button"
        autoFocus
        onClick={() => {
          props.onDone(false);
        }}
      >
        {props.findText('storage.cancel')}
      </button>
      <button
        type="button"
        onClick={() => {
          props.onDone(true);
        }}
      >
        {props.findText('storage.delete')}
      </button>
    </div>
  );
}

// The button's name is its own word plus the project's title, like "Rename My song", for screen readers.
function ActionButton(props: { label: string; titleId: string; onClick: () => void }) {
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
  findText: FindText;
  onOpen: () => void;
  onMode: (mode: RowMode) => void;
}) {
  const { titleId, findText, onMode } = props;
  return (
    <span className="rbs-project-buttons">
      <ActionButton label={findText('storage.open')} titleId={titleId} onClick={props.onOpen} />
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
    </span>
  );
}

/** One project in My Projects, with its actions: open, rename and delete. */
export function ProjectRow({ project, findText, onOpen, onRename, onDelete }: ProjectRowProps) {
  const [mode, setMode] = useState<RowMode>('normal');
  const titleId = useId();
  const title = project.title === '' ? findText('storage.untitled') : project.title;
  return (
    <li className="rbs-project-row">
      <span className="rbs-project-words">
        <span id={titleId} className="rbs-project-title">
          {title}
        </span>{' '}
        <time dateTime={project.modified}>{new Date(project.modified).toLocaleString()}</time>
      </span>
      {mode === 'normal' && (
        <RowActions titleId={titleId} findText={findText} onOpen={onOpen} onMode={setMode} />
      )}
      {mode === 'renaming' && (
        <RenameForm
          title={project.title}
          findText={findText}
          onDone={(newTitle) => {
            setMode('normal');
            if (newTitle !== undefined) onRename(newTitle.trim());
          }}
        />
      )}
      {mode === 'deleting' && (
        <DeleteQuestion
          findText={findText}
          onDone={(isDeleting) => {
            setMode('normal');
            if (isDeleting) onDelete();
          }}
        />
      )}
    </li>
  );
}
