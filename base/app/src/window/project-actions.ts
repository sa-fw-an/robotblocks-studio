import type { Announcer } from '../access/announcer';
import type { ExportParts } from '../export/export-project';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import type { ProjectStorage } from '../storage/index';
import type { Position } from '@rbs/plugin-api';
import type { AppWindowProps } from './app-window-props';
import type { ExampleProject } from './example-groups';
import type { OpenReport } from './open-report';
import type { UserSettings } from './user-settings';

/** What the project menu and its dialogs need: storage, the words, the announcer, the examples and the exporters. */
export type ProjectActionsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  examples: readonly ExampleProject[];
  // Export… lists the plugins' exporters.
  exportParts: ExportParts;
  // A merged project's blocks go beside the open project's; the editor knows how big those are.
  mergeSpot: () => Position;
  // A file that can't be opened or saved says so here.
  notifications: Pick<NotificationStore, 'notify' | 'dismiss' | 'showProgress'>;
  // A file opener's own lines about the file it opened go in the open report.
  openReport: Pick<OpenReport, 'showPluginLines'>;
  // Import backup brings settings too.
  userSettings: Pick<UserSettings, 'change'>;
};

/** The project actions' parts, from the window's. */
export function actionsFromWindow(props: AppWindowProps): ProjectActionsProps {
  const { kernel } = props;
  return {
    storage: props.projectStorage,
    findText: props.findText,
    announcer: props.announcer,
    examples: props.examples,
    exportParts: {
      kernel,
      readProject: () => props.project.read(),
      lastSeed: () => props.run.read().seed,
      whileExporting: (work) => props.run.whileExporting(work),
      blocksPicture: props.blocksPicture,
      playerPage: props.playerPage,
    },
    mergeSpot: props.mergeSpot,
    notifications: props.notifications,
    openReport: props.openReport,
    userSettings: props.userSettings,
  };
}
