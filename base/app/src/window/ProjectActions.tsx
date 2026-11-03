import './project-actions.css';
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PluginInfo } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import { ExportList } from '../export/ExportList';
import type { ExportParts } from '../export/export-project';
import type { FindText } from '../find-text';
import { findFilePickers, MyProjects, useFileActions } from '../storage/index';
import type { FileActions, ProjectStorage } from '../storage/index';
import { ExamplesList } from './ExamplesList';
import { OpenPresetForm, SavePresetForm } from './PresetForms';
import type { PresetActions } from './PresetForms';
import type { ExampleProject } from './ExamplesList';
import { ToolsList } from '../tools/ToolsList';
import type { InstallOffer } from './install-offer';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import type { IconName, Position } from '@rbs/plugin-api';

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
  // The plugins that are on, so each export shows its plugin's icon.
  plugins: readonly PluginInfo[];
  openTool: (tool: string) => void;
  // Teachers save the plugins that are on as a preset file, and students open it (03 §11.5).
  presets: PresetActions;
  // A merged project's blocks go beside the open project's; the editor knows how big those are.
  mergeSpot: () => Position;
  // Install app shows only while the browser offers it (10 §9).
  installOffer: InstallOffer;
};

// The dialogs the project actions open over Settings.
type OpenDialog =
  | 'myProjects'
  | 'examples'
  | 'shortcuts'
  | 'export'
  | 'tools'
  | 'savePreset'
  | 'openPreset'
  | undefined;

type ProjectAction = { words: string; icon: IconName; act: () => void };

// Export… and Tools… show only when a plugin adds something to them, so every item works (09 §7).
function listPluginActions(props: ProjectActionsProps, openDialog: (dialog: OpenDialog) => void) {
  const { registry } = props.exportParts.kernel;
  const actions: ProjectAction[] = [];
  if (registry.exporters.size > 0) {
    const act = () => {
      openDialog('export');
    };
    actions.push({ words: props.findText('window.project.export'), icon: 'share', act });
  }
  if (registry.tools.size > 0) {
    const act = () => {
      openDialog('tools');
    };
    actions.push({ words: props.findText('window.project.tools'), icon: 'tool', act });
  }
  return actions;
}

// A plugin's own actions, like "Start the guided tour". Settings closes first, so what the action shows is in view.
function listSettingsActions(props: ProjectActionsProps): ProjectAction[] {
  const { kernel } = props.exportParts;
  return [...kernel.registry.settingsActions].map(([fullName, action]) => ({
    words: props.findText(action.label),
    icon: pluginIcon(action.icon),
    act: () => {
      props.closeSettings();
      action.act(kernel.apiFor(fullName.slice(0, fullName.indexOf('.'))));
    },
  }));
}

// Save as… shows only where the browser has file pickers; elsewhere every save is a new download (10 §8).
function listSaveActions(findText: FindText, save: FileActions['save']): ProjectAction[] {
  const saveToFile: ProjectAction = {
    words: findText('window.project.saveToFile'),
    icon: 'download',
    act: () => {
      save('save');
    },
  };
  if (findFilePickers() === undefined) return [saveToFile];
  const saveAs: ProjectAction = {
    words: findText('window.project.saveAs'),
    icon: 'file',
    act: () => {
      save('saveAs');
    },
  };
  return [saveToFile, saveAs];
}

// Shown only while the browser offers to install, so it never shows in Safari or Firefox, or once installed (10 §9).
function listInstallActions(props: ProjectActionsProps, isOffered: boolean): ProjectAction[] {
  if (!isOffered) return [];
  const act = () => void props.installOffer.install();
  return [{ words: props.findText('window.project.install'), icon: 'home', act }];
}

// What the list shows now: the save action, and whether the browser offers to install.
type ListState = { save: FileActions['save']; isInstallOffered: boolean };

function listActions(
  props: ProjectActionsProps,
  openDialog: (dialog: OpenDialog) => void,
  { save, isInstallOffered }: ListState,
): ProjectAction[] {
  const { storage, findText, closeSettings } = props;
  const opens = (dialog: OpenDialog) => () => {
    openDialog(dialog);
  };
  return [
    {
      words: findText('window.project.newProject'),
      icon: 'newFile',
      act: () => {
        void storage.newProject();
        closeSettings();
      },
    },
    { words: findText('window.project.myProjects'), icon: 'folder', act: opens('myProjects') },
    { words: findText('window.project.examples'), icon: 'book', act: opens('examples') },
    ...listSaveActions(findText, save),
    ...listPluginActions(props, openDialog),
    {
      words: findText('window.project.plugins'),
      icon: 'puzzle',
      act: () => {
        closeSettings();
        props.openPlugins();
      },
    },
    { words: findText('window.project.savePreset'), icon: 'bookmark', act: opens('savePreset') },
    { words: findText('window.project.openPreset'), icon: 'upload', act: opens('openPreset') },
    { words: findText('window.project.shortcuts'), icon: 'keyboard', act: opens('shortcuts') },
    ...listInstallActions(props, isInstallOffered),
    ...listSettingsActions(props),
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
        mergeSpot={props.mergeSpot}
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
      <ExportList
        parts={props.exportParts}
        plugins={props.plugins}
        findText={findText}
        announcer={props.announcer}
      />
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

// Switching to an opened preset closes the dialog and Settings, so the rebuilt app is in view.
function PresetDialog(props: ProjectDialogProps) {
  const { findText, presets } = props;
  const isSaving = props.dialog === 'savePreset';
  return (
    <WindowDialog
      title={findText(isSaving ? 'window.presets.saveTitle' : 'window.presets.openTitle')}
      closeLabel={findText('window.presets.close')}
      close={props.close}
    >
      {isSaving ? (
        <SavePresetForm presets={presets} findText={findText} />
      ) : (
        <OpenPresetForm
          presets={presets}
          findText={findText}
          onSwitched={() => {
            props.close();
            props.closeSettings();
          }}
        />
      )}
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
  if (props.dialog === 'savePreset' || props.dialog === 'openPreset') {
    return <PresetDialog {...props} />;
  }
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
        mergeSpot={props.mergeSpot}
      />
    </WindowDialog>
  );
}

/** New project, My projects, Examples, Save to a file, Plugins and presets, Keyboard shortcuts and the plugins' actions: the Project section of Settings (09 §5, §7.1, §12). */
export function ProjectActions(props: ProjectActionsProps): ReactNode {
  const [dialog, setDialog] = useState<OpenDialog>();
  const files = useFileActions(props);
  const { installOffer } = props;
  const isInstallOffered = useSyncExternalStore(installOffer.subscribe, installOffer.isOffered);
  return (
    <>
      <ul className="rbs-project-actions">
        {listActions(props, setDialog, { save: files.save, isInstallOffered }).map((action) => (
          <li key={action.words}>
            <button type="button" onClick={action.act}>
              <Icon name={action.icon} />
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
      {files.dialogs}
    </>
  );
}
