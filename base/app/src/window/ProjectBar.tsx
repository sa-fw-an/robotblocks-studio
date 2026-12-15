import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { ProjectStorage } from '../storage/index';
import { IconButton, useEnterKeys } from '@rbs/plugin-api';
import { fillWords } from './language-files';
import { useProject } from './use-project';

type ProjectBarProps = { project: ProjectSource; findText: FindText };

/** What the title needs besides the project: the save state to show under it, and the rename it shares with My Projects. */
type ProjectTitleProps = ProjectBarProps & {
  saveStatus: ReactNode;
  storage: Pick<ProjectStorage, 'renameProject'>;
};

// Undefined when there is nothing to save: an empty name keeps the old one, as does the same name.
function newTitleFrom(typed: string | undefined, oldTitle: string): string | undefined {
  const trimmed = typed?.trim() ?? '';
  return trimmed === '' || trimmed === oldTitle ? undefined : trimmed;
}

type TitleFieldProps = {
  title: string;
  label: string;
  onDone: (typed: string | undefined, isByKey: boolean) => void;
};

// Enter and leaving the box save, Escape keeps the old name. Only the first of them counts.
function TitleField({ title, label, onDone }: TitleFieldProps): ReactNode {
  const hasFinished = useRef(false);
  function finish(typed: string | undefined, isByKey: boolean): void {
    if (hasFinished.current) return;
    hasFinished.current = true;
    onDone(typed, isByKey);
  }
  // Enter is used up: focus goes back to the title button, which this same Enter would press again.
  const enterKeys = useEnterKeys((event) => {
    finish(event.currentTarget.value, true);
  });
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    enterKeys.onKeyDown(event);
    if (event.key !== 'Escape') return;
    // Escape only cancels the rename; it must not also stop the program.
    event.preventDefault();
    event.stopPropagation();
    finish(undefined, true);
  }
  return (
    <input
      className="rbs-title-field"
      aria-label={label}
      defaultValue={title}
      autoFocus
      enterKeyHint="done"
      onFocus={(event) => {
        event.target.select();
      }}
      onBlur={(event) => {
        finish(event.target.value, false);
      }}
      {...enterKeys}
      onKeyDown={onKeyDown}
    />
  );
}

// After Enter or Escape the focus goes back to the title; after a tap elsewhere it stays where it went.
function useRenaming({ project, storage }: ProjectTitleProps, title: string) {
  const [isRenaming, setIsRenaming] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const shouldFocusButton = useRef(false);
  useEffect(() => {
    if (isRenaming || !shouldFocusButton.current) return;
    shouldFocusButton.current = false;
    button.current?.focus();
  }, [isRenaming]);
  function finish(typed: string | undefined, isByKey: boolean): void {
    shouldFocusButton.current = isByKey;
    setIsRenaming(false);
    const newTitle = newTitleFrom(typed, title);
    if (newTitle !== undefined) void storage.renameProject(project.read().id, newTitle);
  }
  function start(): void {
    setIsRenaming(true);
  }
  return { isRenaming, start, finish, button };
}

/** The project title with its save state under it. Pressing the title renames the project. Saving owns the save state's words. */
export function ProjectTitle(props: ProjectTitleProps): ReactNode {
  const { project, findText } = props;
  const { title } = useProject(project);
  const renaming = useRenaming(props, title);
  const shownTitle = title === '' ? findText('window.untitled') : title;
  const renameLabel = fillWords(findText('window.renameProject'), { title: shownTitle });
  return (
    <div className="rbs-title">
      {renaming.isRenaming ? (
        <TitleField
          title={title}
          label={findText('storage.projectName')}
          onDone={renaming.finish}
        />
      ) : (
        <button
          ref={renaming.button}
          type="button"
          className="rbs-title-name"
          aria-label={renameLabel}
          title={renameLabel}
          onClick={renaming.start}
        >
          <span className="rbs-title-words">{shownTitle}</span>
        </button>
      )}
      <span className="rbs-title-save">{props.saveStatus}</span>
    </div>
  );
}

/** Undo and Redo: they walk the edit steps. Each is greyed when there is nothing to walk. */
export function UndoRedo({ project, findText }: ProjectBarProps): ReactNode {
  // Each edit step makes a new project object, so reading it is enough to know when to draw again.
  useProject(project);
  return (
    <div className="rbs-undo-redo">
      <IconButton
        icon="undo"
        label={findText('window.undo')}
        isDisabled={!project.canUndo()}
        onClick={() => {
          project.undo();
        }}
      />
      <IconButton
        icon="redo"
        label={findText('window.redo')}
        isDisabled={!project.canRedo()}
        onClick={() => {
          project.redo();
        }}
      />
    </div>
  );
}
