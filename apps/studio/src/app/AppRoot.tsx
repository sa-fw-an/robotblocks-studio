import { useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  AccessProvider,
  AppWindow,
  BASE_ENGLISH,
  LiveRegions,
  PaletteBar,
  Workspace,
  changeBlockSize,
  chooseLanguageFiles,
  listLanguageNames,
  listPalettes,
  makeBlockEditor,
  makeFindText,
  makeFragments,
  makeKeyboardParts,
  makeLanguageFiles,
  makePageTextMeasurer,
  readBaseSettings,
} from '@rbs/app';
import type {
  Announcer,
  BaseSettingValues,
  BlockEditor,
  EditorState,
  EditorViewStore,
  FindText,
  OpenReport,
  ProjectSource,
  RunSource,
  UserSettings,
} from '@rbs/app';
import { downloadProject, SaveStatus } from '@rbs/app/storage';
import type { ProjectStorage } from '@rbs/app/storage';
import { isBlockShown } from '@rbs/kernel';
import { SHIPPED_EXAMPLES } from '../examples/shipped-examples';
import { PRESET_WORDS } from '../presets/preset-words';
import { snapshotKernel } from './kernel-snapshot';
import type { KernelSnapshot } from './kernel-snapshot';
import { Notices } from './Notices';
import type { OtherTabWarning } from './other-tab-warning';
import type { PluginOffer } from './plugin-offer';
import type { PluginSet, PluginSetView } from './plugin-set';
import type { PluginWords } from './plugin-words';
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
  otherTab: OtherTabWarning;
  openReport: OpenReport;
  offer: PluginOffer;
  pluginWords: PluginWords;
  editorState: EditorState;
};

// The test languages are offered only when the page address asks for them, as in `?pseudo-languages` (12 §8).
const LANGUAGE_NAMES = listLanguageNames(
  new URLSearchParams(location.search).has('pseudo-languages'),
);

// Reads the App's own settings, and draws blocks at the block size setting, live (09 §8.1).
function useBaseSettings(parts: AppParts): BaseSettingValues {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const settings = readBaseSettings(values, Object.keys(LANGUAGE_NAMES));
  useLayoutEffect(() => {
    changeBlockSize(parts.editorState.workspace, settings.blockSize);
  }, [parts, settings.blockSize]);
  return settings;
}

// The words follow the language setting live, without a reload (09 §9.3).
function useFindText(parts: AppParts, set: PluginSetView, language: string): FindText {
  return useMemo(() => {
    // The preset cards' words sit with the plugins' words, under `presets`.
    const englishWords = { ...parts.pluginWords.en, presets: PRESET_WORDS.en ?? {} };
    const english = makeLanguageFiles(BASE_ENGLISH, englishWords);
    const chosenWords = { ...parts.pluginWords[language], presets: PRESET_WORDS[language] ?? {} };
    const findText = makeFindText(chooseLanguageFiles(language, english, chosenWords), english);
    // Plugins find their words through api.text, so they follow the language too.
    set.base.setWords(findText);
    return findText;
  }, [language, parts, set]);
}

// A new language or a rebuild lays every block out again, so the editor is made again (08 §4.3, 03 §11.2).
// Its state is made once, in startApp, so the selection, trash, zoom and run feedback stay.
function useEditor(
  parts: AppParts,
  set: PluginSetView,
  kernel: KernelSnapshot,
  findText: FindText,
): BlockEditor {
  const { source, storage, run } = parts;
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
          runStack: (top) => void run.runStack(top),
          fragments: makeFragments({
            setup: base.programSetup,
            readProject: () => source.read(),
            storedAssetHashes: () => storage.storedAssetHashes(),
            reportProblems: (problems) => {
              parts.openReport.show(problems);
            },
          }),
        },
        parts.editorState,
      ),
    [parts, base, kernel, preset, source, storage, run, findText],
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

// The save state under the project title; while storage is full it offers a download (10 §7.4).
function SaveStatusUnderTitle({ parts, findText }: { parts: AppParts; findText: FindText }) {
  const { storage } = parts;
  return (
    <SaveStatus
      appStorage={storage.appStorage}
      findText={findText}
      announcer={parts.announcer}
      onDownload={() => void downloadProject(storage, findText('storage.untitled'))}
    />
  );
}

// On a phone the palette drawer slides away when a drag starts, so the window hears about drags (08 §13.2).
function useIsDragging(parts: AppParts): boolean {
  const view = parts.editorState.workspace;
  return useSyncExternalStore(view.subscribe, () => view.getState().drag !== undefined);
}

/** The whole app: the window with the editor, saving and the keyboard layer joined in (12 §6). */
export function AppRoot({ parts }: { parts: AppParts }): ReactNode {
  const { storage } = parts;
  const set = useSyncExternalStore(parts.pluginSet.subscribe, parts.pluginSet.read);
  const kernel = useMemo(() => snapshotKernel(set.base.kernel), [set]);
  const settings = useBaseSettings(parts);
  const findText = useFindText(parts, set, settings.language);
  const editor = useEditor(parts, set, kernel, findText);
  const keyboard = useMemo(() => makeKeyboardParts(editor, parts.announcer), [editor, parts]);
  const isDragging = useIsDragging(parts);
  const plugins = usePluginsDialog(parts, findText);
  return (
    <>
      <LiveRegions announcer={parts.announcer} />
      <AccessProvider parts={keyboard}>
        <AppWindow
          kernel={kernel}
          engine={set.base.engine}
          run={parts.run}
          project={parts.source}
          storage={storage.appStorage}
          userSettings={parts.userSettings}
          findText={findText}
          languages={LANGUAGE_NAMES}
          announcer={parts.announcer}
          projectStorage={storage}
          examples={SHIPPED_EXAMPLES}
          openPlugins={plugins.open}
          saveStatus={<SaveStatusUnderTitle parts={parts} findText={findText} />}
          notices={<Notices parts={parts} findText={findText} />}
          palettes={<PaletteBar editor={editor} userSettings={parts.userSettings} />}
          workspace={<Workspace editor={editor} />}
          isDragging={isDragging}
        />
        {plugins.dialog}
      </AccessProvider>
    </>
  );
}
