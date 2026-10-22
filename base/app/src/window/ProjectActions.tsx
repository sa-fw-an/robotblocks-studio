import { useId, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import { useFocusReturn } from '../focus-return';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { IconButton } from './icons';

/** What the project actions need: storage, the words, and ways to open the Plugins screen and close Settings. */
export type ProjectActionsProps = {
  storage: ProjectStorage;
  findText: FindText;
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
  closeSettings: () => void;
};

type MyProjectsDialogProps = {
  storage: ProjectStorage;
  findText: FindText;
  close: () => void;
  onOpened: () => void;
};

// My Projects opens as a dialog over Settings; Escape or Close shuts it (09 §5, §13.1).
function MyProjectsDialog({ storage, findText, close, onOpened }: MyProjectsDialogProps) {
  const titleId = useId();
  useFocusReturn();
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape here closes the dialog only; it must not also close Settings or stop the program (09 §7.1).
    event.preventDefault();
    close();
  }
  return (
    <div className="rbs-dialog" role="dialog" aria-labelledby={titleId} onKeyDown={closeOnEscape}>
      <div className="rbs-dialog-header">
        <h2 id={titleId}>{findText('storage.myProjects')}</h2>
        <IconButton icon="close" label={findText('window.project.close')} onClick={close} />
      </div>
      <MyProjects storage={storage} findText={findText} onOpened={onOpened} />
    </div>
  );
}

function listActions(props: ProjectActionsProps, openMyProjects: () => void) {
  const { storage, findText, closeSettings } = props;
  return [
    {
      words: findText('window.project.newProject'),
      act: () => {
        void storage.newProject();
        closeSettings();
      },
    },
    { words: findText('window.project.myProjects'), act: openMyProjects },
    {
      words: findText('window.project.saveToFile'),
      act: () => void downloadProject(storage, findText('storage.untitled')),
    },
    {
      words: findText('window.project.plugins'),
      act: () => {
        closeSettings();
        props.openPlugins();
      },
    },
  ];
}

/** New project, My projects, Save to a file, and Plugins and presets: the Project section of Settings (09 §5, §12). */
export function ProjectActions(props: ProjectActionsProps): ReactNode {
  const [isMyProjectsOpen, setIsMyProjectsOpen] = useState(false);
  const actions = listActions(props, () => {
    setIsMyProjectsOpen(true);
  });
  return (
    <>
      <ul className="rbs-project-actions">
        {actions.map((action) => (
          <li key={action.words}>
            <button type="button" onClick={action.act}>
              {action.words}
            </button>
          </li>
        ))}
      </ul>
      {isMyProjectsOpen && (
        <MyProjectsDialog
          storage={props.storage}
          findText={props.findText}
          close={() => {
            setIsMyProjectsOpen(false);
          }}
          onOpened={props.closeSettings}
        />
      )}
    </>
  );
}
