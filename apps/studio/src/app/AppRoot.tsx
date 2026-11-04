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
  BlockHelpList,
  HiddenProblemNotice,
  LiveRegions,
  PaletteBar,
  Workspace,
  changeBlockSize,
  chooseLanguageFiles,
  drawEditorBlocks,
  findMergeSpot,
  findToolOfStack,
  listPalettes,
  makeBlockEditor,
  makeFindText,
  makeFragments,
  makeKeyboardParts,
  makeLanguageFiles,
  makePageTextMeasurer,
  readBaseSettings,
  showBlock,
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
  ToolStore,
  UserSettings,
} from '@rbs/app';
import { downloadProject, SaveStatus } from '@rbs/app/storage';
import type { ProjectStorage } from '@rbs/app/storage';
import { isBlockShown } from '@rbs/kernel';
import type { BlockId } from '@rbs/plugin-api';
import { SHIPPED_EXAMPLES } from '../examples/shipped-examples';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { makePlayerFile } from '../player/player-file';
import { PRESET_WORDS } from '../presets/preset-words';
import { APP_VERSION } from '../start-base';
import { snapshotKernel } from './kernel-snapshot';
import type { KernelSnapshot } from './kernel-snapshot';
import type { LanguageWords } from './language-words';
import { makePresetActions } from './custom-presets';
import { Notices } from './Notices';
import type { OtherTabWarning } from './other-tab-warning';
import type { PluginOffer } from './plugin-offer';
import { OFFERED_LANGUAGES } from './offered-languages';
import type { PluginSet, PluginSetView } from './plugin-set';
import { PluginsDialog } from './PluginsDialog';

/** Everything the app root is handed once the base and storage have started. */
export type AppParts = {
  pluginSet: PluginSet;
  source: ProjectSource;
  storage: ProjectStorage;
  // The user's settings with the preset's values underneath (03 §12).
  userSettings: UserSettings;
  run: RunSource;
  view: EditorViewStore;
  announcer: Announcer;
  // The window's notifications, which plugins send with `api.notify` (09 §10).
  notifications: NotificationStore;
  otherTab: OtherTabWarning;
  openReport: OpenReport;
  offer: PluginOffer;
  languageWords: LanguageWords;
  editorState: EditorState;
  // The open tool windows. Made once, so they stay open across rebuilds (09 §14).
  toolStore: ToolStore;
  // The browser's offer to install the app, heard from the very start (10 §9).
  installOffer: InstallOffer;
};

// Reads the App's own settings, and draws blocks at the block size setting, live (09 §8.1).
function useBaseSettings(parts: AppParts): BaseSettingValues {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const settings = readBaseSettings(values, Object.keys(OFFERED_LANGUAGES));
  useLayoutEffect(() => {
    changeBlockSize(parts.editorState.workspace, settings.blockSize);
  }, [parts, settings.blockSize]);
  return settings;
}

// A newly chosen language shows once its words have loaded; until then the last one stays (10 §3.2).
function useShownLanguage(parts: AppParts, chosen: string): string {
  const [shown, setShown] = useState(chosen);
  useEffect(() => {
    let isStillChosen = true;
    void parts.languageWords.load(chosen).then(() => {
      if (isStillChosen) setShown(chosen);
      void keepLoadedFilesOffline();
    });
    return () => {
      isStillChosen = false;
    };
  }, [parts, chosen]);
  return shown;
}

// The words follow the language setting live, without a reload (09 §9.3).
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
    return findText;
  }, [language, parts, set]);
}

// A click on a tool block opens its tool instead of running anything (04 §11.4).
function runOrOpenTool(parts: AppParts, kernel: KernelSnapshot, top: BlockId): void {
  const findBlock = (fullName: string) => kernel.registry.blocks.get(fullName);
  const tool = findToolOfStack(parts.source.read(), findBlock, top);
  if (tool === undefined) void parts.run.runStack(top);
  else parts.toolStore.open(tool, { openedFrom: top });
}

// A new language or a rebuild lays every block out again, so the editor is made again (08 §4.3, 03 §11.2).
// Its state is made once, in startApp, so the selection, trash, zoom and run feedback stay.
function useEditor(
  parts: AppParts,
  set: PluginSetView,
  kernel: KernelSnapshot,
  findText: FindText,
): BlockEditor {
  const { source, storage } = parts;
  const { base, preset } = set;
  return useMemo(
    () =>
      makeBlockEditor(
        {
          source,
          registry: kernel.registry,
          apiFor: kernel.apiFor,
          findText,
          palettes: listPalettes(kernel, findText, (name) => isBlockShown(preset, name)),
          view: parts.view,
          measureText: makePageTextMeasurer(),
          runStack: (top) => {
            runOrOpenTool(parts, kernel, top);
          },
          fragments: makeFragments({
            setup: base.programSetup,
            readProject: () => source.read(),
            storedAssetHashes: () => storage.storedAssetHashes(),
            reportProblems: (problems) => {
              parts.openReport.show(problems);
            },
          }),
          userSettings: parts.userSettings,
          readAsset: (asset) => base.assets.read(asset),
        },
        parts.editorState,
      ),
    [parts, base, kernel, preset, source, storage, findText],
  );
}

// The Plugins and presets screen sits here, beside the window, since it rebuilds the app (03 §11.2).
function usePluginsDialog(parts: AppParts, findText: FindText) {
  const [isOpen, setIsOpen] = useState(false);
  const dialog = isOpen && (
    <PluginsDialog
      pluginSet={parts.pluginSet}
      project={parts.source}
      findText={findText}
      close={() => {
        setIsOpen(false);
      }}
    />
  );
  return {
    open: () => {
      setIsOpen(true);
    },
    dialog,
  };
}

// The save state under the project title; while storage is full a notification offers a download (10 §7.4).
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

// On a phone the palette drawer slides away when a drag starts, so the window hears about drags (08 §13.2).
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
  openPlugins: () => void;
  isDragging: boolean;
};

type EditorViews = Pick<
  AppWindowProps,
  | 'hiddenProblem'
  | 'showBlock'
  | 'palettes'
  | 'workspace'
  | 'blockHelp'
  | 'blocksPicture'
  | 'mergeSpot'
>;

// The parts of the window that the block editor draws.
function editorViews(parts: AppParts, editor: BlockEditor): EditorViews {
  return {
    hiddenProblem: (showBlocks) => <HiddenProblemNotice editor={editor} showBlocks={showBlocks} />,
    showBlock: (block) => {
      showBlock(editor, block);
    },
    palettes: <PaletteBar editor={editor} userSettings={parts.userSettings} />,
    workspace: <Workspace editor={editor} />,
    blockHelp: (showBlocks) => <BlockHelpList editor={editor} showBlocks={showBlocks} />,
    blocksPicture: () => drawEditorBlocks(editor, parts.source.read()),
    mergeSpot: () => findMergeSpot(editor.layoutsFor(parts.source.read())),
  };
}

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
      storage={parts.storage.appStorage}
      userSettings={parts.userSettings}
      findText={findText}
      appVersion={APP_VERSION}
      wordsLanguage={props.shownLanguage}
      languages={OFFERED_LANGUAGES}
      announcer={parts.announcer}
      notifications={parts.notifications}
      projectStorage={parts.storage}
      examples={SHIPPED_EXAMPLES}
      openPlugins={props.openPlugins}
      saveStatus={<SaveStatusUnderTitle parts={parts} findText={findText} />}
      notices={<Notices parts={parts} findText={findText} />}
      {...editorViews(parts, props.editor)}
      isDragging={props.isDragging}
      toolStore={parts.toolStore}
      playerPage={(project) => makePlayerFile(project, set.base.assets)}
      presets={presets}
      installOffer={parts.installOffer}
      openReport={parts.openReport}
    />
  );
}

/** The whole app: the window with the editor, saving and the keyboard layer joined in (12 §6). */
export function AppRoot({ parts }: { parts: AppParts }): ReactNode {
  const set = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const kernel = useMemo(() => snapshotKernel(set.base.kernel), [set]);
  const settings = useBaseSettings(parts);
  const shownLanguage = useShownLanguage(parts, settings.language);
  const findText = useFindText(parts, set, shownLanguage);
  const editor = useEditor(parts, set, kernel, findText);
  const keyboard = useMemo(() => makeKeyboardParts(editor, parts.announcer), [editor, parts]);
  const plugins = usePluginsDialog(parts, findText);
  // Read here, above the keyboard layer, so a drop redraws the layer and the blocks together.
  const isDragging = useIsDragging(parts);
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
          openPlugins={plugins.open}
          isDragging={isDragging}
        />
        {plugins.dialog}
      </AccessProvider>
    </>
  );
}
