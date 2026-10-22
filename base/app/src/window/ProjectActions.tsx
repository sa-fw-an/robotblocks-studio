import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import { ExportList } from '../export/ExportList';
import type { ExportParts } from '../export/export-project';
import type { FindText } from '../find-text';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { ExamplesList } from './ExamplesList';
import type { ExampleProject } from './ExamplesList';
import { ToolsList } from '../tools/ToolsList';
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
  // Export… lists the plugins' exporters; Tools… lists their tools (09 §6, §7).
  exportParts: ExportParts;
  openTool: (tool: string) => void;
};

// The dialogs the project actions open over Settings.
type OpenDialog = 'myProjects' | 'examples' | 'shortcuts' | 'export' | 'tools' | undefined;

type ProjectAction = { words: string; act: () => void };

// Export… and Tools… show only when a plugin adds something to them, so every item works (09 §7).
function listPluginActions(props: ProjectActionsProps, openDialog: (dialog: OpenDialog) => void) {
  const { registry } = props.exportParts.kernel;
  const actions: ProjectAction[] = [];
  if (registry.exporters.size > 0) {
    const act = () => {
      openDialog('export');
    };
    actions.push({ words: props.findText('window.project.export'), act });
  }
  if (registry.tools.size > 0) {
    const act = () => {
      openDialog('tools');
    };
    actions.push({ words: props.findText('window.project.tools'), act });
  }
  return actions;
}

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
    ...listPluginActions(props, openDialog),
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

function ExportDialog(props: ProjectDialogProps) {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.export.title')}
      closeLabel={findText('window.export.close')}
      close={props.close}
    >
      <ExportList parts={props.exportParts} findText={findText} announcer={props.announcer} />
    </WindowDialog>
  );
}

// Opening a tool closes the list and Settings, so the tool window is in view.
function ToolsDialog(props: ProjectDialogProps) {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.toolsList.title')}
      closeLabel={findText('window.toolsList.close')}
      close={props.close}
    >
      <ToolsList
        registry={props.exportParts.kernel.registry}
        findText={findText}
        open={(tool) => {
          props.close();
          props.closeSettings();
          props.openTool(tool);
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
  if (props.dialog === 'export') return <ExportDialog {...props} />;
  if (props.dialog === 'tools') return <ToolsDialog {...props} />;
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
