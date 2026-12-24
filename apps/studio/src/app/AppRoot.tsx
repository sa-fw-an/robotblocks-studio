import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import {
  AccessProvider,
  AppWindow,
  BASE_ENGLISH,
  LiveRegions,
  changeBlockSize,
  chooseLanguageFiles,
  makeFindText,
  makeKeyboardParts,
  makeLanguageFiles,
  readBaseSettings,
  useHiddenPlugins,
  useVisualFrames,
} from '@rbs/app';
import type {
  Announcer,
  AppWindowProps,
  BaseSettingValues,
  BlockEditor,
  EditorState,
  EditorViewStore,
  FindText,
  InstallOffer,
  NotificationStore,
  OpenReport,
  ProjectSource,
  RunSource,
  ServerConnector,
  ToolStore,
  UserSettings,
} from '@rbs/app';
import { downloadProject, SaveStatus } from '@rbs/app/storage';
import type { ProjectStorage } from '@rbs/app/storage';
import { SHIPPED_EXAMPLES } from '../examples/shipped-examples';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { makePlayerFile } from '../player/player-file';
import { PRESET_WORDS } from '../presets/preset-words';
import { APP_VERSION } from '../start-base';
import { snapshotKernel } from './kernel-snapshot';
import type { KernelSnapshot } from './kernel-snapshot';
import type { LanguageWords } from './language-words';
import type { WaitingNotifications } from './waiting-notifications';
import { makePresetActions } from './custom-presets';
import { Notices } from './Notices';
import type { OtherTabWarning } from './other-tab-warning';
import type { PluginOffer } from './plugin-offer';
import { OFFERED_LANGUAGES } from './offered-languages';
import type { PluginSet, PluginSetView } from './plugin-set';
import { makePluginSwitches } from './plugin-switches';
import { CATALOG_INFOS, PluginsSettings } from './PluginsSettings';
import { findStartScreen, isLinkVisit } from './start-flow';
import { editorViews, useEditor } from './block-editor-parts';

// Read as the page loads, since a plugin that opens a link takes it out of the address.
const wasOpenedByLink = isLinkVisit(location.search);

/** Everything the app root is handed once the base and storage have started. */
export type AppParts = {
  pluginSet: PluginSet;
  source: ProjectSource;
  storage: ProjectStorage;
  // The user's settings with the preset's values underneath.
  userSettings: UserSettings;
  run: RunSource;
  view: EditorViewStore;
  announcer: Announcer;
  // The window's notifications, which plugins send with `api.notify`.
  notifications: NotificationStore;
  // Plugins' notifications reach the window through here, so one sent before the words arrive waits for them.
  waitingNotifications: WaitingNotifications;
  otherTab: OtherTabWarning;
  openReport: OpenReport;
  offer: PluginOffer;
  languageWords: LanguageWords;
  editorState: EditorState;
  // The open tool windows. Made once, so they stay open across rebuilds.
  toolStore: ToolStore;
  // The browser's offer to install the app, heard from the very start.
  installOffer: InstallOffer;
  // The one connection to the server, opened before the plugins start and kept across rebuilds.
  serverConnector: ServerConnector;
};

// Reads the App's own settings, and draws blocks at the block size setting, live.
function useBaseSettings(parts: AppParts): BaseSettingValues {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const settings = readBaseSettings(values, Object.keys(OFFERED_LANGUAGES));
  useLayoutEffect(() => {
    changeBlockSize(parts.editorState.workspace, settings.blockSize);
  }, [parts, settings.blockSize]);
  return settings;
}

// A newly chosen language shows once its words have loaded; until then the last one stays. Offline, a language never
// used before can't load, so the window says so, and it loads once the browser is back online.
function useShownLanguage(parts: AppParts, chosen: string): string {
  const [shown, setShown] = useState(() => (parts.languageWords.read(chosen) ? chosen : 'en'));
  useEffect(() => {
    let isStillChosen = true;
    const show = () => {
      if (isStillChosen) setShown(chosen);
      void keepLoadedFilesOffline();
    };
    const tell = () => {
      parts.waitingNotifications.notify({ kind: 'warning', words: 'window.languageNotLoaded' });
    };
    const load = () => {
      void parts.languageWords.load(chosen).then(show, tell);
    };
    load();
    window.addEventListener('online', load);
    return () => {
      isStillChosen = false;
      window.removeEventListener('online', load);
    };
  }, [parts, chosen]);
  return shown;
}

// The words follow the language setting live, without a reload.
function useFindText(parts: AppParts, set: PluginSetView, language: string): FindText {
  return useMemo(() => {
    const { english: englishWords } = parts.languageWords;
    const chosenWords = parts.languageWords.read(language) ?? englishWords;
    // The preset cards' words sit with the plugins' words, under `presets`.
    const englishPlugins = { ...englishWords.plugins, presets: PRESET_WORDS.en ?? {} };
    const english = makeLanguageFiles(BASE_ENGLISH, englishPlugins);
    const chosenPlugins = { ...chosenWords.plugins, presets: PRESET_WORDS[language] ?? {} };
    const files = chooseLanguageFiles(language, english, chosenWords.base, chosenPlugins);
    const findText = makeFindText(files, english);
    // Plugins find their words through api.text, so they follow the language too.
    set.base.setWords(findText);
    parts.waitingNotifications.showInWords(findText);
    return findText;
  }, [language, parts, set]);
}

// The save state under the project title; while storage is full a notification offers a download.
function SaveStatusUnderTitle({ parts, findText }: { parts: AppParts; findText: FindText }) {
  const { storage } = parts;
  const download = useCallback(() => {
    void downloadProject(storage, findText('storage.untitled'));
  }, [storage, findText]);
  return (
    <SaveStatus
      appStorage={storage.appStorage}
      findText={findText}
      notifications={parts.notifications}
      onDownload={download}
    />
  );
}

// On a phone the palette drawer slides away when a drag starts, so the window hears about drags.
function useIsDragging(parts: AppParts): boolean {
  const view = parts.editorState.workspace;
  return useSyncExternalStore(view.subscribe, () => view.getState().drag !== undefined);
}

type JoinedWindowProps = {
  parts: AppParts;
  set: PluginSetView;
  kernel: KernelSnapshot;
  findText: FindText;
  shownLanguage: string;
  editor: BlockEditor;
  liveParts: Pick<AppWindowProps, 'hiddenPlugins' | 'isDragging'>;
};

// The window, with the editor, saving and the notices joined in.
function JoinedWindow(props: JoinedWindowProps): ReactNode {
  const { parts, set, findText } = props;
  const presets = useMemo(() => makePresetActions(parts.pluginSet, parts.userSettings), [parts]);
  return (
    <AppWindow
      kernel={props.kernel}
      messages={set.base.kernel.messages}
      engine={set.base.engine}
      run={parts.run}
      project={parts.source}
      userSettings={parts.userSettings}
      isHomeAtStart={findStartScreen(parts.userSettings.read(), wasOpenedByLink) === 'none'}
      isLinkVisit={wasOpenedByLink}
      findText={findText}
      appVersion={APP_VERSION}
      wordsLanguage={props.shownLanguage}
      languages={OFFERED_LANGUAGES}
      announcer={parts.announcer}
      notifications={parts.notifications}
      projectStorage={parts.storage}
      examples={SHIPPED_EXAMPLES}
      pluginsPage={(links) => (
        <PluginsSettings parts={parts} findText={findText} presetFiles={presets} links={links} />
      )}
      pluginSwitches={makePluginSwitches(parts.pluginSet, set)}
      saveStatus={<SaveStatusUnderTitle parts={parts} findText={findText} />}
      notices={<Notices parts={parts} findText={findText} isLinkVisit={wasOpenedByLink} />}
      {...editorViews(parts, props.editor)}
      {...props.liveParts}
      toolStore={parts.toolStore}
      playerPage={(project) => makePlayerFile(project, set.base.assets)}
      installOffer={parts.installOffer}
      openReport={parts.openReport}
      keepWindowParts={(windowParts) => {
        set.base.setWindowParts(windowParts);
      }}
    />
  );
}

/** The whole app: the window with the editor, saving and the keyboard layer joined in. */
export function AppRoot({ parts }: { parts: AppParts }): ReactNode {
  const set = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const kernel = useMemo(() => snapshotKernel(set.base.kernel), [set]);
  const settings = useBaseSettings(parts);
  const shownLanguage = useShownLanguage(parts, settings.language);
  const findText = useFindText(parts, set, shownLanguage);
  const hiddenPlugins = useHiddenPlugins(CATALOG_INFOS, parts.serverConnector);
  const editor = useEditor(parts, set, { kernel, findText, hiddenPlugins });
  const keyboard = useMemo(() => makeKeyboardParts(editor, parts.announcer), [editor, parts]);
  // Read here, above the keyboard layer, so a drop redraws the layer and the blocks together.
  const isDragging = useIsDragging(parts);
  useVisualFrames(set.base.engine, parts.editorState.feedback);
  return (
    <>
      <LiveRegions announcer={parts.announcer} />
      <AccessProvider parts={keyboard}>
        <JoinedWindow
          parts={parts}
          set={set}
          kernel={kernel}
          findText={findText}
          shownLanguage={shownLanguage}
          editor={editor}
          liveParts={{ hiddenPlugins, isDragging }}
        />
      </AccessProvider>
    </>
  );
}
