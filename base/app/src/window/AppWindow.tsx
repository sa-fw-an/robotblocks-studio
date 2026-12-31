import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Notifications } from '../notifications/Notifications';
import { HomeScreen } from '../start/HomeScreen';
import { useAppAddress } from './use-app-address';
import { useFileActions } from '../storage/index';
import type { FileActions } from '../storage/index';
import { useStoredOpener } from './use-stored-opener';
import { SkipLinks } from './SkipLinks';
import { readBaseSettings } from './base-settings';
import { HelpButton } from './HelpButton';
import { shownRegistry } from './hidden-plugins';
import { EmptyHint } from './EmptyHint';
import type { BaseSettingValues } from './base-settings';
import { copyErrorDetails } from './error-details';
import { useFailureNotices } from './failure-notices';
import { useFileDrop } from './use-file-drop';
import { useLayoutSize } from './layout-size';
import { PageTitle } from './PageTitle';
import { PhoneBar } from './PhoneBar';
import { ProjectTitle } from './ProjectBar';
import { exportFromKey } from './export-from-key';
import type { PhoneView } from './PhoneBar';
import { listPieces } from './piece-order';
import type { PieceParts } from './PieceView';
import { SettingsButton } from './SettingsButton';
import { PLUGINS_SECTION } from './setting-sections';
import { useSettingsDoor } from './settings-door';
import type { SettingsDoor } from './settings-door';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { useAnnounceLoop } from './use-announce-loop';
import { usePlay } from './use-play';
import type { SharedPlay } from './use-play';
import { usePhoneView } from './use-phone-view';
import { useStageOnPlay } from './use-stage-on-play';
import { useShownBlocks } from './use-shown-blocks';
import { useWindowKeys } from './use-window-keys';
import { useWindowLook } from './use-window-look';
import { WindowRoot } from './WindowCover';
import { WindowMiddle } from './WindowMiddle';
import { makeAppActions } from './app-actions';
import type { AppWindowProps } from './app-window-props';
import '../dropdown.css';
import './window.css';
import './toolbar.css';
import './layout.css';
import './settings.css';
import './setting-rows.css';
import './dialogs.css';
import './switch.css';
import './phone.css';
import './safe-area.css';
import './look.css';
import './motion.css';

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
function useWindowSetup(partsRef: RefObject<HTMLDivElement | null>, props: AppWindowProps) {
  const settings = useBaseSettings(props);
  const files = useFileActions({
    ...props,
    storage: props.projectStorage,
    registry: props.kernel.registry,
  });
  // Handed over after every draw, so the plugin's call always reaches this draw's questions, and its editor.
  useEffect(() => {
    props.keepWindowParts({
      openProject: files.openProject,
      blocksPicture: props.blocksPicture,
      actions: makeAppActions(props),
    });
  });
  const play = usePlay(props);
  useWindowKeys(partsRef, {
    ...props,
    pressPlay: play.pressPlay,
    files,
    exportWith: (exporter) => {
      exportFromKey(props, exporter);
    },
  });
  const fileDrop = useFileDrop(files.openFile);
  useFailureNotices(props);
  useAnnounceLoop(props);
  return { settings, play, files, fileDrop };
}

// The Stage tab shows only when a plugin fills the stage space.
function phoneViews(hasStage: boolean): PhoneView[] {
  return hasStage ? ['blocks', 'stage', 'tools'] : ['blocks', 'tools'];
}

// The phone CSS reads which tab shows and whether the palette drawer is open from these.
function phoneAttributes(isPhone: boolean, phone: { view: PhoneView; isPaletteOpen: boolean }) {
  if (!isPhone) return {};
  return {
    'data-phone-view': phone.view,
    'data-palettes': phone.isPaletteOpen ? 'open' : undefined,
  };
}

// On a phone the status bar sits in the Tools tab, so its "Show me" first switches to the Blocks tab.
function drawStatusBar(
  props: AppWindowProps,
  parts: PieceParts,
  choosePhoneView: (view: PhoneView) => void,
): ReactNode {
  return (
    <StatusBar
      {...props}
      storage={props.projectStorage.appStorage}
      pieces={listPieces(props.kernel.registry, 'status.bar')}
      parts={parts}
      hiddenProblem={props.hiddenProblem(() => {
        choosePhoneView('blocks');
      })}
    />
  );
}

type ToolbarSettings = {
  play: SharedPlay;
  files: FileActions;
  slowSeconds: number;
  settingsDoor: SettingsDoor;
  choosePhoneView: (view: PhoneView) => void;
  openHome: () => void;
};

// The block lands in the workspace, so on a phone the Blocks tab must show before the editor can place it.
function startBlockAdder(props: AppWindowProps, choosePhoneView: (view: PhoneView) => void) {
  const { addStartBlock } = props;
  if (addStartBlock === undefined) return undefined;
  return () => {
    flushSync(() => {
      choosePhoneView('blocks');
    });
    addStartBlock();
  };
}

function drawToolbar(
  props: AppWindowProps,
  parts: PieceParts,
  settings: ToolbarSettings,
): ReactNode {
  return (
    <Toolbar
      {...props}
      play={settings.play}
      slowSeconds={settings.slowSeconds}
      openHome={settings.openHome}
      addStartBlock={startBlockAdder(props, settings.choosePhoneView)}
      projectTitle={<ProjectTitle {...props} files={settings.files} />}
      registry={shownRegistry(props.kernel.registry, props.hiddenPlugins)}
      parts={parts}
      helpButton={
        <HelpButton
          parts={parts}
          guide={props.guide}
          blockHelp={props.blockHelp}
          showBlocks={() => {
            settings.choosePhoneView('blocks');
          }}
          appVersion={props.appVersion}
          privacy={{
            ...props.kernel,
            hiddenPlugins: props.hiddenPlugins,
            catalog: props.pluginSwitches.list.map(({ info }) => info),
          }}
          registry={props.kernel.registry}
        />
      }
      settingsButton={<SettingsButton {...props} door={settings.settingsDoor} />}
    />
  );
}

// Home opens at the start of a later visit, and from the toolbar's icon. Home, Examples and each project have an address.
// Once Home closes the plugins hear `app.homeClosed`, so a plugin that opens something at the start, like a shared link, waits for it.
function useHome(props: AppWindowProps) {
  const stored = useStoredOpener(props);
  const address = useAppAddress({
    ...props,
    ...stored,
    onCovered: () => {
      props.engine.stop();
    },
    onUncovered: () => {
      props.messages.send('app.homeClosed', {});
    },
  });
  const home = address.screen !== 'project' && (
    <HomeScreen
      {...props}
      registry={shownRegistry(props.kernel.registry, props.hiddenPlugins)}
      close={() => {
        address.go('project');
      }}
      isExamplesOpen={address.screen === 'examples'}
      openExamples={() => {
        address.go('examples');
      }}
      closeExamples={address.closeExamples}
    />
  );
  return {
    home,
    open: () => {
      address.go('home');
    },
  };
}

// On a phone, a block that a tool shows brings the Blocks tab forward first, and Play brings the stage.
function usePhoneTabs(props: AppWindowProps, isSlow: boolean) {
  const phone = usePhoneView(props.isDragging);
  useShownBlocks({
    ...props,
    showBlocks: () => {
      phone.choose('blocks');
    },
  });
  useStageOnPlay({ ...props, phone, isSlow });
  return phone;
}

type MiddleParts = {
  isPhone: boolean;
  statusBar: ReactNode;
  phone: ReturnType<typeof usePhoneView>;
  settingsDoor: SettingsDoor;
};

function drawMiddle(props: AppWindowProps, parts: PieceParts, middle: MiddleParts): ReactNode {
  return (
    <WindowMiddle
      {...props}
      workspace={
        <>
          {props.workspace}
          <EmptyHint {...props} />
        </>
      }
      registry={shownRegistry(props.kernel.registry, props.hiddenPlugins)}
      parts={parts}
      toolParts={{
        ...props,
        store: props.toolStore,
        copyErrorDetails: (error) => void copyErrorDetails(props, error),
      }}
      phoneStatusBar={middle.isPhone ? middle.statusBar : undefined}
      tellBlocksAdded={middle.phone.closePalettes}
      openPhonePalettes={middle.phone.openPalettes}
      openPluginGroup={(group) => {
        middle.settingsDoor.open({ section: PLUGINS_SECTION, group });
      }}
    />
  );
}

/** The whole window: its nine named spaces, filled by the base, the editor and the plugins' pieces. */
export function AppWindow(props: AppWindowProps): ReactNode {
  const { kernel, findText } = props;
  const partsRef = useRef<HTMLDivElement>(null);
  const isPhone = useLayoutSize() === 'phone';
  const { settings, play, files, fileDrop } = useWindowSetup(partsRef, props);
  const phone = usePhoneTabs(props, play.isSlow);
  const parts: PieceParts = { kernel, findText };
  const hasStage = listPieces(kernel.registry, 'stage').length > 0;
  const statusBar = drawStatusBar(props, parts, phone.choose);
  const home = useHome(props);
  const settingsDoor = useSettingsDoor(props.toolStore);
  return (
    <WindowRoot partsRef={partsRef} {...phoneAttributes(isPhone, phone)} {...fileDrop}>
      <SkipLinks {...props} hasStage={hasStage} choosePhoneView={phone.choose} />
      <PageTitle project={props.project} findText={findText} />
      {props.notices}
      {drawToolbar(props, parts, {
        play,
        files,
        slowSeconds: settings.slowSpeed,
        settingsDoor,
        choosePhoneView: phone.choose,
        openHome: home.open,
      })}
      {/* Home covers this place, so it draws them itself. */}
      {home.home === false && <Notifications store={props.notifications} findText={findText} />}
      {drawMiddle(props, parts, { isPhone, statusBar, phone, settingsDoor })}
      {/* On a phone the one bottom bar is the tab bar, so the status items move into the Tools tab. */}
      {isPhone ? (
        <PhoneBar {...phone} views={phoneViews(hasStage)} chosen={phone.view} findText={findText} />
      ) : (
        statusBar
      )}
      {files.dialogs}
      {home.home}
    </WindowRoot>
  );
}
