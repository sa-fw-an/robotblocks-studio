import { useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  AccessProvider,
  AppMenu,
  AppWindow,
  BASE_ENGLISH,
  LiveRegions,
  PaletteBar,
  Workspace,
  changeBlockSize,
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
  LanguageFiles,
  OpenReport,
  ProjectSource,
  RunSource,
  UserSettings,
} from '@rbs/app';
import { downloadProject, SaveStatus } from '@rbs/app/storage';
import type { ProjectStorage } from '@rbs/app/storage';
import { isBlockShown } from '@rbs/kernel';
import presetEnglish from '../presets/text/en.json' with { type: 'json' };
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

// A language is offered when the base has its words file (09 §9.1).
const BASE_LANGUAGES: Record<string, LanguageFiles> = { en: BASE_ENGLISH };
const LANGUAGE_NAMES = Object.fromEntries(
  Object.entries(BASE_LANGUAGES).map(([code, files]) => [
    code,
    makeFindText(files, files)('window.languageName'),
  ]),
);

// Reads the App's own settings, and draws blocks at the block size setting, live (09 §8.1).
function useBaseSettings(parts: AppParts): BaseSettingValues {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const settings = readBaseSettings(values, Object.keys(BASE_LANGUAGES));
  useLayoutEffect(() => {
    changeBlockSize(parts.editorState.workspace, settings.blockSize);
  }, [parts, settings.blockSize]);
  return settings;
}

// The words follow the language setting live, without a reload (09 §9.3).
function useFindText(parts: AppParts, set: PluginSetView, language: string): FindText {
  return useMemo(() => {
    // The preset cards' words sit with the plugins' words, under `presets`.
    const englishWords = { ...parts.pluginWords.en, presets: presetEnglish };
    const english = makeLanguageFiles(BASE_ENGLISH, englishWords);
    const chosenBase = BASE_LANGUAGES[language] ?? BASE_ENGLISH;
    const chosen = makeLanguageFiles(chosenBase, parts.pluginWords[language] ?? {});
    const findText = makeFindText(chosen, english);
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

// The app menu, and the Plugins screen it opens. The screen sits here, as My Projects sits in the menu.
function MenuWithPlugins({ parts, findText }: { parts: AppParts; findText: FindText }): ReactNode {
  const [isPluginsOpen, setIsPluginsOpen] = useState(false);
  return (
    <>
      <AppMenu
        storage={parts.storage}
        findText={findText}
        openPlugins={() => {
          setIsPluginsOpen(true);
        }}
      />
      {isPluginsOpen && (
        <PluginsDialog
          pluginSet={parts.pluginSet}
          project={parts.source}
          findText={findText}
          close={() => {
            setIsPluginsOpen(false);
          }}
        />
      )}
    </>
  );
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
          menu={<MenuWithPlugins parts={parts} findText={findText} />}
          saveStatus={<SaveStatusUnderTitle parts={parts} findText={findText} />}
          notices={<Notices parts={parts} findText={findText} />}
          palettes={<PaletteBar editor={editor} />}
          workspace={<Workspace editor={editor} />}
          isDragging={isDragging}
        />
      </AccessProvider>
    </>
  );
}
