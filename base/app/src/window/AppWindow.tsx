import type { Kernel } from '@rbs/kernel';
import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { Notifications } from '../notifications/Notifications';
import type { NotificationStore } from '../notifications/notification-store';
import type { ProjectSource } from '../project-source';
import type { AppStorage } from '../storage';
import { useFileActions } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { listBaseSettings, readBaseSettings } from './base-settings';
import { HelpButton } from './HelpButton';
import type { InstallOffer } from './install-offer';
import type { BaseSettingValues } from './base-settings';
import { useDrawingFrames } from './due-visuals';
import type { ExampleProject } from './ExamplesList';
import { IconButton } from '@rbs/plugin-api';
import type { DrawingEngine } from './due-visuals';
import { useLayoutSize } from './layout-size';
import { PhoneBar } from './PhoneBar';
import { ProjectActions } from './ProjectActions';
import type { PhoneView } from './PhoneBar';
import { listPieces } from './piece-order';
import type { PieceParts } from './PieceView';
import type { RunEngine, RunSource } from './run-source';
import { listSettingSections } from './setting-sections';
import { SettingsScreen } from './SettingsScreen';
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
  // The base's own messages, like `app.keyPressed`, go out here (09 §7.1).
  messages: Pick<Kernel['messages'], 'send'>;
  // The run controls drive it, and the window shows its booked drawings on every screen frame (07 §5).
  engine: RunEngine & DrawingEngine;
  run: RunSource;
  project: ProjectSource;
  storage: AppStorage;
  userSettings: UserSettings;
  findText: FindText;
  // The app's release version, which Help ▸ About shows; the join knows it from its build (09 §11).
  appVersion: string;
  // The language findText speaks: the setting's, once its words have arrived (10 §3.2).
  wordsLanguage: string;
  // Each language the base has words for, by code, with its name in that language (09 §9.1).
  languages: Readonly<Record<string, string>>;
  // The app's one screen-reader voice (09 §13.1).
  announcer: Announcer;
  // What plugins and the App send with `notify`, shown under the toolbar (09 §10).
  notifications: NotificationStore;
  // Settings' Project section saves and opens projects here (09 §5).
  projectStorage: ProjectStorage;
  // The example projects Settings' Project section offers; the join holds their files.
  examples: readonly ExampleProject[];
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
  // The save state under the title, the palette bar and the workspace come from other App parts.
  saveStatus: ReactNode;
  // Warnings that stay while they apply, like an update or the project open in another tab (09 §10).
  notices: ReactNode;
  // "Problem in a block — show me" in the status bar, from the editor (08 §12).
  // It gets a way to show the Blocks tab, since on a phone the status bar sits in the Panels tab (09 §4).
  hiddenProblem: (showBlocks: () => void) => ReactNode;
  // The editor glides to a block and makes it glow, for a plugin's `api.tools.showBlock` (09 §6.2).
  showBlock: (block: BlockId) => void;
  palettes: ReactNode;
  workspace: ReactNode;
  // Every block the palettes show, with its help, for Help ▸ Block help (09 §11.1).
  // It gets a way to close Block help and show the Blocks tab, for an example dragged out of it.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // True while blocks are being dragged: on a phone the palette drawer then slides away (08 §13.2).
  isDragging: boolean;
  // The open tool windows, kept by the App across rebuilds (09 §6).
  toolStore: ToolStore;
  // Exporters get the blocks as an SVG; the editor that lays them out is the join's (11 §6.2).
  blocksPicture: () => string;
  // The play-only page for the HTML exporter is the join's build, so the join fills it (05 §11.4).
  playerPage: (project: Project) => Promise<string>;
  // Teachers' presets are the join's, since switching preset rebuilds the app (03 §11.5).
  presets: PresetActions;
  // Where a merged project's blocks go: right of the blocks now, from the editor's layout (05 §11).
  mergeSpot: () => Position;
  // The browser's offer to install the app, which Settings › Project shows (10 §9).
  installOffer: InstallOffer;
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

// The window's settings, page-wide keys and drawing frames, which every layout has.
// The keys save and open files, so the questions that opening asks are drawn here too.
function useWindowSetup(rootRef: RefObject<HTMLDivElement | null>, props: AppWindowProps) {
  const settings = useBaseSettings(props);
  const files = useFileActions({ ...props, storage: props.projectStorage });
  useWindowKeys(rootRef, { ...props, files });
  useDrawingFrames(props.engine);
  return { settings, fileDialogs: files.dialogs };
}

// The settings screen lists the App's own sections, then one per plugin (09 §12).
function Settings(props: AppWindowProps & { close: () => void }): ReactNode {
  const { kernel } = props;
  const sections = listSettingSections(
    listBaseSettings(Object.keys(props.languages)),
    kernel.registry.settings,
    kernel.plugins,
    props.findText,
  );
  const projectActions = (
    <ProjectActions
      storage={props.projectStorage}
      findText={props.findText}
      announcer={props.announcer}
      examples={props.examples}
      openPlugins={props.openPlugins}
      closeSettings={props.close}
      exportParts={{
        kernel,
        readProject: () => props.project.read(),
        lastSeed: () => props.run.read().seed,
        whileExporting: (work) => props.run.whileExporting(work),
        blocksPicture: props.blocksPicture,
        playerPage: props.playerPage,
      }}
      plugins={kernel.plugins.map((plugin) => plugin.info)}
      openTool={(tool) => {
        props.toolStore.open(tool);
      }}
      presets={props.presets}
      mergeSpot={props.mergeSpot}
      installOffer={props.installOffer}
    />
  );
  return <SettingsScreen {...props} sections={sections} projectActions={projectActions} />;
}

// The gear button and the screen it opens, with the project actions as its first section (09 §5, §12).
function SettingsButton(props: AppWindowProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <IconButton
        icon="settings"
        label={props.findText('window.openSettings')}
        onClick={() => {
          setIsOpen(true);
        }}
      />
      {isOpen && (
        <Settings
          {...props}
          close={() => {
            setIsOpen(false);
          }}
        />
      )}
    </>
  );
}

// The Stage tab shows only when a plugin fills the stage space (09 §3.2).
function phoneViews(hasStage: boolean): PhoneView[] {
  return hasStage ? ['blocks', 'stage', 'panels'] : ['blocks', 'panels'];
}

// The phone CSS reads which tab shows and whether the palette drawer is open from these (09 §4).
function phoneAttributes(isPhone: boolean, phone: { view: PhoneView; isPaletteOpen: boolean }) {
  if (!isPhone) return {};
  return {
    'data-phone-view': phone.view,
    'data-palettes': phone.isPaletteOpen ? 'open' : undefined,
  };
}

// On a phone the status bar sits in the Panels tab, so its "Show me" first switches to the Blocks tab (09 §4).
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

/** The whole window: its nine named spaces, filled by the base, the editor and the plugins' pieces (09 §3). */
export function AppWindow(props: AppWindowProps): ReactNode {
  const { kernel, findText } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const isPhone = useLayoutSize() === 'phone';
  const phone = usePhoneView(props.isDragging);
  const { settings, fileDialogs } = useWindowSetup(rootRef, props);
  const parts: PieceParts = { kernel, findText };
  const hasStage = listPieces(kernel.registry, 'stage').length > 0;
  const statusBar = drawStatusBar(props, parts, phone.choose);
  useShownBlocks({
    ...props,
    showBlocks: () => {
      phone.choose('blocks');
    },
  });
  // On a phone the one bottom bar is the tab bar, so the status items move into the Panels tab (09 §4).
  const bottomBar = (
    <PhoneBar {...phone} views={phoneViews(hasStage)} chosen={phone.view} findText={findText} />
  );

  return (
    <div ref={rootRef} className="rbs-window" {...phoneAttributes(isPhone, phone)}>
      <SkipLinks findText={findText} hasStage={hasStage} />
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
