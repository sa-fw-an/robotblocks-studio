import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { useFileActions } from '../storage/index';
import { Icon, IconButton, useCloseOnBack } from '@rbs/plugin-api';
import type { AppWindowProps } from './app-window-props';
import { fillWords } from './language-files';
import { actionsFromWindow } from './project-actions';
import { ProjectDialog } from './ProjectDialogs';
import type { OpenDialog } from './ProjectDialogs';
import { ProjectMenu } from './ProjectMenu';
import { useProject } from './use-project';

type ProjectBarProps = { project: ProjectSource; findText: FindText };

// The menu and the dialog it opened, like Examples. A close by key gives the focus back to the title.
function useMenuState() {
  const [isOpen, setIsOpen] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>();
  const button = useRef<HTMLButtonElement>(null);
  function close(isByKey: boolean): void {
    setIsOpen(false);
    if (isByKey) button.current?.focus();
  }
  const closeDialog = useCallback(() => {
    setDialog(undefined);
  }, []);
  useCloseOnBack(closeDialog, dialog !== undefined);
  return { isOpen, setIsOpen, dialog, setDialog, closeDialog, button, close };
}

type TitleButtonProps = {
  menu: ReturnType<typeof useMenuState>;
  shownTitle: string;
  findText: FindText;
};

function TitleButton({ menu, shownTitle, findText }: TitleButtonProps): ReactNode {
  const label = fillWords(findText('window.projectMenu.button'), { title: shownTitle });
  return (
    <button
      ref={menu.button}
      type="button"
      className="rbs-title-name"
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={menu.isOpen}
      onClick={() => {
        menu.setIsOpen(!menu.isOpen);
      }}
    >
      <span className="rbs-title-words" dir="auto">
        {shownTitle}
      </span>
      <Icon name="rollDown" />
    </button>
  );
}

/** The project title with its save state under it. Pressing the title opens the project menu. Saving owns the save state's words. */
export function ProjectTitle(props: AppWindowProps): ReactNode {
  const { findText } = props;
  const { title } = useProject(props.project);
  const menu = useMenuState();
  const parts = actionsFromWindow(props);
  const files = useFileActions({ ...parts, registry: props.kernel.registry });
  const shownTitle = title === '' ? findText('window.untitled') : title;
  return (
    <div className="rbs-title">
      <TitleButton menu={menu} shownTitle={shownTitle} findText={findText} />
      <span className="rbs-title-save">{props.saveStatus}</span>
      {menu.isOpen && (
        <ProjectMenu
          parts={parts}
          title={title}
          files={files}
          opener={menu.button.current}
          openDialog={menu.setDialog}
          close={menu.close}
        />
      )}
      <ProjectDialog {...parts} dialog={menu.dialog} close={menu.closeDialog} />
      {files.dialogs}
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
