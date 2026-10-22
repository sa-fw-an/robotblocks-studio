import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { ExamplesList } from './ExamplesList';
import type { ExampleProject } from './ExamplesList';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

/** What the project actions need: storage, the words, the announcer, the examples, and ways to open the Plugins screen and close Settings. */
export type ProjectActionsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  examples: readonly ExampleProject[];
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
  closeSettings: () => void;
};

// The dialogs the project actions open over Settings.
type OpenDialog = 'myProjects' | 'examples' | 'shortcuts' | undefined;

function listActions(props: ProjectActionsProps, openDialog: (dialog: OpenDialog) => void) {
  const { storage, findText, closeSettings } = props;
  const opens = (dialog: OpenDialog) => () => {
    openDialog(dialog);
  };
  return [
    {
      words: findText('window.project.newProject'),
      act: () => {
        void storage.newProject();
        closeSettings();
      },
    },
    { words: findText('window.project.myProjects'), act: opens('myProjects') },
    { words: findText('window.project.examples'), act: opens('examples') },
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
    { words: findText('window.project.shortcuts'), act: opens('shortcuts') },
  ];
}

type ProjectDialogProps = ProjectActionsProps & { dialog: OpenDialog; close: () => void };

// Opening an example closes the dialog and Settings too, on every layout.
function ExamplesDialog(props: ProjectDialogProps) {
  const { findText, close } = props;
  return (
    <WindowDialog
      title={findText('window.examples.title')}
      closeLabel={findText('window.examples.close')}
      close={close}
    >
      <ExamplesList
        examples={props.examples}
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={() => {
          close();
          props.closeSettings();
        }}
      />
    </WindowDialog>
  );
}

// Escape or Close shuts only the dialog, not Settings (09 §7.1).
function ProjectDialog(props: ProjectDialogProps) {
  const { findText, close } = props;
  if (props.dialog === 'shortcuts') return <ShortcutsDialog findText={findText} close={close} />;
  if (props.dialog === 'examples') return <ExamplesDialog {...props} />;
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

/** New project, My projects, Examples, Save to a file, Plugins and presets, and Keyboard shortcuts: the Project section of Settings (09 §5, §7.1, §12). */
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
