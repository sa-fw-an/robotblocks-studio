import type { Kernel } from '@rbs/kernel';
import type { BlockId, FilesApi, PluginInfo, Position, Project, ServerApi } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import type { ProjectSource } from '../project-source';
import type { ProjectStorage } from '../storage/index';
import type { ToolStore } from '../tools/tool-store';
import type { ExampleProject } from './example-groups';
import type { InstallOffer } from './install-offer';
import type { OpenReport } from './open-report';
import type { SettingsLinks } from '../plugins-screen/PluginsScreen';
import type { RunEngine, RunSource } from './run-source';
import type { UserSettings } from './user-settings';

/** One plugin the user can switch: its label, whether it is on now, and whether the preset picks it. */
type PluginSwitch = { info: PluginInfo; isOn: boolean; isInPreset: boolean };

/** Every plugin the app knows, with a way to turn plugins on or off. Each change rebuilds the app. */
type PluginSwitches = {
  list: PluginSwitch[];
  turnOn: (plugins: readonly string[]) => void;
  turnOff: (plugins: readonly string[]) => void;
};

/** Everything the join hands the window: the base's parts, the words, and the editor's views. */
export type AppWindowProps = {
  kernel: Pick<Kernel, 'registry' | 'apiFor' | 'plugins'>;
  // The base's own messages, like `app.keyPressed`, go out here.
  messages: Pick<Kernel['messages'], 'send'>;
  // The run controls drive it, and the window shows its booked drawings on every screen frame.
  engine: RunEngine;
  run: RunSource;
  project: ProjectSource;
  userSettings: UserSettings;
  // True on a later visit, when no start screen such as the intro covers the window, so Home opens at start.
  isHomeAtStart: boolean;
  // True when the address names something to open, like a shared link's `?id=`, so the blocks show in place of Home.
  isLinkVisit: boolean;
  findText: FindText;
  // The app's release version, which Help ▸ About shows; the join knows it from its build.
  appVersion: string;
  // The language findText speaks: the setting's, once its words have arrived.
  wordsLanguage: string;
  // Each language the base has words for, by code, with its name in that language.
  languages: Readonly<Record<string, string>>;
  // The app's one screen-reader voice.
  announcer: Announcer;
  // What plugins and the App send with `notify`, shown under the toolbar.
  notifications: NotificationStore;
  // Settings' Project section saves and opens projects here.
  projectStorage: ProjectStorage;
  // The example projects Settings' Project section offers; the join holds their files.
  examples: readonly ExampleProject[];
  // Settings' Plugins page: What you make and every plugin's switch. The join draws it, since each change rebuilds the app.
  pluginsPage: (links: SettingsLinks) => ReactNode;
  // Every plugin, on or off, to switch from the window; the plugin set is the join's.
  pluginSwitches: PluginSwitches;
  // The plugins whose buttons, tiles and tools hide now, by name: those that need a server while none is set.
  hiddenPlugins: ReadonlySet<string>;
  // The save state under the title, the palette bar and the workspace come from other App parts.
  saveStatus: ReactNode;
  // Warnings that stay while they apply, like an update or the project open in another tab.
  notices: ReactNode;
  // "Problem in a block — show me" in the status bar, from the editor.
  // It gets a way to show the Blocks tab, since on a phone the status bar sits in the Tools tab.
  hiddenProblem: (showBlocks: () => void) => ReactNode;
  // The editor glides to a block and makes it glow, for a plugin's `api.tools.showBlock`.
  showBlock: (block: BlockId) => void;
  // Adds a block that starts on Play as a new stack and shows it. Undefined when no plugin that is on has one.
  addStartBlock: (() => void) | undefined;
  // Hides every block or shows them again, for Alt H.
  hideOrShowBlocks: () => void;
  palettes: ReactNode;
  workspace: ReactNode;
  // Every block the palettes show, with its help, for Help ▸ Block help.
  // It gets a way to close Block help and show the Blocks tab, for an example dragged out of it.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // The pages of Help ▸ Guide, given the same way. Undefined while no plugin adds a page.
  guide: ((showBlocks: () => void) => ReactNode) | undefined;
  // True while blocks are being dragged: on a phone the palette drawer then slides away.
  isDragging: boolean;
  // The open tool windows, kept by the App across rebuilds.
  toolStore: ToolStore;
  // Exporters get the blocks as an SVG; the editor that lays them out is the join's.
  // Home's cards pass a stored project; with none it draws the open one.
  blocksPicture: (project?: Project) => string;
  // The play-only page for the HTML exporter is the join's build, so the join fills it.
  playerPage: (project: Project) => Promise<string>;
  // Where a merged project's blocks go: right of the blocks now, from the editor's layout.
  mergeSpot: () => Position;
  // The browser's offer to install the app, which Settings › Project shows.
  installOffer: InstallOffer;
  // The connection to the server, which Settings › Online shows live.
  serverConnection: Pick<ServerApi, 'connection' | 'watchConnection'>;
  // A file opener's own lines about the file it opened go in the open report.
  openReport: Pick<OpenReport, 'showPluginLines'>;
  // The window hands its way of opening save files and of drawing blocks to the join, for a plugin's `api.files`.
  keepWindowParts: (parts: Pick<FilesApi, 'openProject' | 'blocksPicture'>) => void;
};
