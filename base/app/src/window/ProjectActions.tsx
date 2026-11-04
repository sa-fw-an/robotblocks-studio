import './project-actions.css';
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PluginInfo } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { ExportParts } from '../export/export-project';
import type { FindText } from '../find-text';
import { pluginOfName } from '../full-name';
import type { NotificationStore } from '../notifications/notification-store';
import type { OpenReport } from './open-report';
import { findFilePickers, useFileActions } from '../storage/index';
import type { FileActions, ProjectStorage } from '../storage/index';
import type { PresetActions } from './PresetForms';
import type { ExampleProject } from './ExamplesList';
import type { InstallOffer } from './install-offer';
import { ProjectDialog } from './ProjectDialogs';
import type { OpenDialog } from './ProjectDialogs';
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
  // A file that can't be opened or saved says so here (09 §10).
  notifications: Pick<NotificationStore, 'notify'>;
  // A file opener's own lines about the file it opened go in the open report (05 §11.3).
  openReport: Pick<OpenReport, 'showPluginLines'>;
};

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
      action.act(kernel.apiFor(pluginOfName(fullName)));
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

/** New project, My projects, Examples, Save to a file, Plugins and presets, Keyboard shortcuts and the plugins' actions: the Project section of Settings (09 §5, §7.1, §12). */
export function ProjectActions(props: ProjectActionsProps): ReactNode {
  const [dialog, setDialog] = useState<OpenDialog>();
  const files = useFileActions({ ...props, registry: props.exportParts.kernel.registry });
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
