import type { Kernel } from '@rbs/kernel';
import type { BlockId, FilesApi, Position, Project } from '@rbs/plugin-api';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { Notifications } from '../notifications/Notifications';
import type { NotificationStore } from '../notifications/notification-store';
import type { ProjectSource } from '../project-source';
import type { AppStorage } from '../storage';
import { useFileActions } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { readBaseSettings } from './base-settings';
import { HelpButton } from './HelpButton';
import type { InstallOffer } from './install-offer';
import type { OpenReport } from './open-report';
import type { BaseSettingValues } from './base-settings';
import { useDrawingFrames } from './due-visuals';
import { useFailureNotices } from './failure-notices';
import { useFileDrop } from './use-file-drop';
import type { ExampleProject } from './ExamplesList';
import type { DrawingEngine } from './due-visuals';
import { useLayoutSize } from './layout-size';
import { PageTitle } from './PageTitle';
import { PhoneBar } from './PhoneBar';
import type { PhoneView } from './PhoneBar';
import { listPieces } from './piece-order';
import type { PieceParts } from './PieceView';
import type { RunEngine, RunSource } from './run-source';
import { SettingsButton } from './SettingsButton';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { usePhoneView } from './use-phone-view';
import { useShownBlocks } from './use-shown-blocks';
import type { UserSettings } from './user-settings';
import type { ToolStore } from '../tools/tool-store';
import type { PresetActions } from './PresetForms';
import { useWindowKeys } from './use-window-keys';
import { useWindowLook } from './use-window-look';
import { WindowMiddle } from './WindowMiddle';
import './window.css';
import './toolbar.css';
import './layout.css';
import './settings.css';
import './dialogs.css';
import './switch.css';
import './phone.css';
import './safe-area.css';
import './look.css';
import './motion.css';

/** Everything the join hands the window: the base's parts, the words, and the editor's views. */
export type AppWindowProps = {
  kernel: Pick<Kernel, 'registry' | 'apiFor' | 'plugins'>;
  // The base's own messages, like `app.keyPressed`, go out here.
  messages: Pick<Kernel['messages'], 'send'>;
  // The run controls drive it, and the window shows its booked drawings on every screen frame.
  engine: RunEngine & DrawingEngine;
  run: RunSource;
  project: ProjectSource;
  storage: AppStorage;
  userSettings: UserSettings;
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
  // The Plugins and presets screen is the join's, since it rebuilds the app.
  openPlugins: () => void;
  // The save state under the title, the palette bar and the workspace come from other App parts.
  saveStatus: ReactNode;
  // Warnings that stay while they apply, like an update or the project open in another tab.
  notices: ReactNode;
  // "Problem in a block — show me" in the status bar, from the editor.
  // It gets a way to show the Blocks tab, since on a phone the status bar sits in the Panels tab.
  hiddenProblem: (showBlocks: () => void) => ReactNode;
  // The editor glides to a block and makes it glow, for a plugin's `api.tools.showBlock`.
  showBlock: (block: BlockId) => void;
  palettes: ReactNode;
  workspace: ReactNode;
  // Every block the palettes show, with its help, for Help ▸ Block help.
  // It gets a way to close Block help and show the Blocks tab, for an example dragged out of it.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // True while blocks are being dragged: on a phone the palette drawer then slides away.
  isDragging: boolean;
  // The open tool windows, kept by the App across rebuilds.
  toolStore: ToolStore;
  // Exporters get the blocks as an SVG; the editor that lays them out is the join's.
  blocksPicture: () => string;
  // The play-only page for the HTML exporter is the join's build, so the join fills it.
  playerPage: (project: Project) => Promise<string>;
  // Teachers' presets are the join's, since switching preset rebuilds the app.
  presets: PresetActions;
  // Where a merged project's blocks go: right of the blocks now, from the editor's layout.
  mergeSpot: () => Position;
  // The browser's offer to install the app, which Settings › Project shows.
  installOffer: InstallOffer;
  // A file opener's own lines about the file it opened go in the open report.
  openReport: Pick<OpenReport, 'showPluginLines'>;
  // The window hands its way of opening save files to the join, for a plugin's `api.files.openProject`.
  keepProjectOpener: (openProject: FilesApi['openProject']) => void;
};

function SkipLinks({ findText, hasStage }: { findText: FindText; hasStage: boolean }): ReactNode {
  return (
    <div className="rbs-skip-links">
      <a href="#rbs-workspace">{findText('window.skipToBlocks')}</a>
      {hasStage && <a href="#rbs-stage">{findText('window.skipToStage')}</a>}
      <a href="#run-controls">{findText('window.skipToRunControls')}</a>
    </div>
  );
}

// Reads the App's own settings and puts the theme, text size and the words' language on the page.
function useBaseSettings(props: AppWindowProps): BaseSettingValues {
  const { userSettings, kernel, findText, languages } = props;
  const userValues = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const settings = readBaseSettings(userValues, Object.keys(languages));
  useWindowLook({
    themeChoice: settings.theme,
    blockStyle: settings.blockStyle,
    textSize: settings.textSize,
    colorDefaults: kernel.registry.colors,
    language: props.wordsLanguage,
    direction: findText('window.direction'),
  });
  return settings;
}

// The window's settings, page-wide keys, file drops and drawing frames, which every layout has.
// The keys and drops open files, so the questions that opening asks are drawn here too.
function useWindowSetup(rootRef: RefObject<HTMLDivElement | null>, props: AppWindowProps) {
  const settings = useBaseSettings(props);
  const files = useFileActions({
    ...props,
    storage: props.projectStorage,
    registry: props.kernel.registry,
  });
  // Handed over after every draw, so the plugin's call always reaches this draw's questions.
  useEffect(() => {
    props.keepProjectOpener(files.openProject);
  });
  useWindowKeys(rootRef, { ...props, files });
  const fileDrop = useFileDrop(files.openFile);
  useDrawingFrames(props.engine);
  useFailureNotices(props.notifications, props.findText);
  return { settings, fileDialogs: files.dialogs, fileDrop };
}

// The Stage tab shows only when a plugin fills the stage space.
function phoneViews(hasStage: boolean): PhoneView[] {
  return hasStage ? ['blocks', 'stage', 'panels'] : ['blocks', 'panels'];
}

// The phone CSS reads which tab shows and whether the palette drawer is open from these.
function phoneAttributes(isPhone: boolean, phone: { view: PhoneView; isPaletteOpen: boolean }) {
  if (!isPhone) return {};
  return {
    'data-phone-view': phone.view,
    'data-palettes': phone.isPaletteOpen ? 'open' : undefined,
  };
}

// On a phone the status bar sits in the Panels tab, so its "Show me" first switches to the Blocks tab.
function drawStatusBar(
  props: AppWindowProps,
  parts: PieceParts,
  choosePhoneView: (view: PhoneView) => void,
): ReactNode {
  return (
    <StatusBar
      {...props}
      pieces={listPieces(props.kernel.registry, 'status.bar')}
      parts={parts}
      hiddenProblem={props.hiddenProblem(() => {
        choosePhoneView('blocks');
      })}
    />
  );
}

function drawToolbar(
  props: AppWindowProps,
  parts: PieceParts,
  settings: { slowSeconds: number; choosePhoneView: (view: PhoneView) => void },
): ReactNode {
  return (
    <Toolbar
      {...props}
      slowSeconds={settings.slowSeconds}
      registry={props.kernel.registry}
      parts={parts}
      helpButton={
        <HelpButton
          findText={props.findText}
          blockHelp={props.blockHelp}
          showBlocks={() => {
            settings.choosePhoneView('blocks');
          }}
          appVersion={props.appVersion}
        />
      }
      settingsButton={<SettingsButton {...props} />}
    />
  );
}

/** The whole window: its nine named spaces, filled by the base, the editor and the plugins' pieces. */
export function AppWindow(props: AppWindowProps): ReactNode {
  const { kernel, findText } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const isPhone = useLayoutSize() === 'phone';
  const phone = usePhoneView(props.isDragging);
  const { settings, fileDialogs, fileDrop } = useWindowSetup(rootRef, props);
  const parts: PieceParts = { kernel, findText };
  const hasStage = listPieces(kernel.registry, 'stage').length > 0;
  const statusBar = drawStatusBar(props, parts, phone.choose);
  useShownBlocks({
    ...props,
    showBlocks: () => {
      phone.choose('blocks');
    },
  });
  // On a phone the one bottom bar is the tab bar, so the status items move into the Panels tab.
  const bottomBar = (
    <PhoneBar {...phone} views={phoneViews(hasStage)} chosen={phone.view} findText={findText} />
  );

  return (
    <div ref={rootRef} className="rbs-window" {...phoneAttributes(isPhone, phone)} {...fileDrop}>
      <SkipLinks findText={findText} hasStage={hasStage} />
      <PageTitle project={props.project} findText={findText} />
      {props.notices}
      {drawToolbar(props, parts, {
        slowSeconds: settings.slowSpeed,
        choosePhoneView: phone.choose,
      })}
      <Notifications store={props.notifications} findText={findText} />
      <WindowMiddle
        {...props}
        registry={kernel.registry}
        parts={parts}
        toolParts={{ ...props, store: props.toolStore }}
        phoneStatusBar={isPhone ? statusBar : undefined}
      />
      {isPhone ? bottomBar : statusBar}
      {fileDialogs}
    </div>
  );
}
