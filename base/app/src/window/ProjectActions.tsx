import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

/** What the project actions need: storage, the words, the announcer, and ways to open the Plugins screen and close Settings. */
export type ProjectActionsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
  closeSettings: () => void;
};

// The dialogs the project actions open over Settings.
type OpenDialog = 'myProjects' | 'shortcuts' | undefined;

function listActions(props: ProjectActionsProps, openDialog: (dialog: OpenDialog) => void) {
  const { storage, findText, closeSettings } = props;
  return [
    {
      words: findText('window.project.newProject'),
      act: () => {
        void storage.newProject();
        closeSettings();
      },
    },
    {
      words: findText('window.project.myProjects'),
      act: () => {
        openDialog('myProjects');
      },
    },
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
    {
      words: findText('window.project.shortcuts'),
      act: () => {
        openDialog('shortcuts');
      },
    },
  ];
}

// Escape or Close shuts only the dialog, not Settings (09 §7.1).
function ProjectDialog(props: ProjectActionsProps & { dialog: OpenDialog; close: () => void }) {
  const { findText, close } = props;
  if (props.dialog === 'shortcuts') return <ShortcutsDialog findText={findText} close={close} />;
  if (props.dialog === undefined) return null;
  return (
    <WindowDialog
      title={findText('storage.myProjects')}
      closeLabel={findText('window.project.close')}
      close={close}
    >
      <MyProjects
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={props.closeSettings}
      />
    </WindowDialog>
  );
}

/** New project, My projects, Save to a file, Plugins and presets, and Keyboard shortcuts: the Project section of Settings (09 §5, §7.1, §12). */
export function ProjectActions(props: ProjectActionsProps): ReactNode {
  const [dialog, setDialog] = useState<OpenDialog>();
  return (
    <>
      <ul className="rbs-project-actions">
        {listActions(props, setDialog).map((action) => (
          <li key={action.words}>
            <button type="button" onClick={action.act}>
              {action.words}
            </button>
          </li>
        ))}
      </ul>
      <ProjectDialog
        {...props}
        dialog={dialog}
        close={() => {
          setDialog(undefined);
        }}
      />
    </>
  );
}
