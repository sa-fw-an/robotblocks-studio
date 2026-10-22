import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  AccessProvider,
  AppMenu,
  AppWindow,
  BASE_ENGLISH,
  LiveRegions,
  OpenReportNotice,
  PaletteBar,
  Workspace,
  listPalettes,
  makeBlockEditor,
  makeFindText,
  makeFragments,
  makeKeyboardParts,
  makeLanguageFiles,
  makePageTextMeasurer,
  readBaseSettings,
  useAnnounceOnce,
} from '@rbs/app';
import type {
  Announcer,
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
import { downloadProject, SaveStatus, UpdatePrompt } from '@rbs/app/storage';
import type { ProjectStorage } from '@rbs/app/storage';
import { useAppUpdate } from '../offline/app-update';
import type { Base } from '../start-base';
import type { OtherTabWarning } from './other-tab-warning';
import type { PluginWords } from './plugin-words';

/** Everything the app root is handed once the base and storage have started. */
export type AppParts = {
  base: Base;
  source: ProjectSource;
  storage: ProjectStorage;
  userSettings: UserSettings;
  run: RunSource;
  view: EditorViewStore;
  announcer: Announcer;
  otherTab: OtherTabWarning;
  openReport: OpenReport;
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

// The words follow the language setting live, without a reload (09 §9.3).
function useFindText(parts: AppParts): FindText {
  const values = useSyncExternalStore(parts.userSettings.subscribe, parts.userSettings.read);
  const { language } = readBaseSettings(values, Object.keys(BASE_LANGUAGES));
  return useMemo(() => {
    const english = makeLanguageFiles(BASE_ENGLISH, parts.pluginWords.en ?? {});
    const chosenBase = BASE_LANGUAGES[language] ?? BASE_ENGLISH;
    const chosen = makeLanguageFiles(chosenBase, parts.pluginWords[language] ?? {});
    const findText = makeFindText(chosen, english);
    // Plugins find their words through api.text, so they follow the language too.
    parts.base.setWords(findText);
    return findText;
  }, [language, parts]);
}

// A new language lays every block out again, so the editor is made again with the new words (08 §4.3).
// Its state is made once, in startApp, so the trash, zoom and run feedback stay.
function useEditor(parts: AppParts, findText: FindText): BlockEditor {
  const { base, source, storage, run } = parts;
  return useMemo(
    () =>
      makeBlockEditor(
        {
          source,
          registry: base.kernel.registry,
          apiFor: (plugin) => base.kernel.apiFor(plugin),
          findText,
          palettes: listPalettes(base.kernel, findText, () => true),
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
    [parts, base, source, storage, run, findText],
  );
}

// The other-tab warning and the update prompt stay at the top of the window while they apply (09 §10).
function Notices({ parts, findText }: { parts: AppParts; findText: FindText }): ReactNode {
  const isOpenElsewhere = useSyncExternalStore(parts.otherTab.subscribe, parts.otherTab.read);
  const { status } = useSyncExternalStore(parts.run.subscribe, parts.run.read);
  const update = useAppUpdate();
  useAnnounceOnce(
    isOpenElsewhere,
    findText('storage.openInAnotherTab'),
    parts.announcer,
    'assertive',
  );
  // Stop the run and save any waiting change before the new version loads (10 §6.2).
  async function beforeReload(): Promise<void> {
    parts.base.engine.stop();
    await parts.storage.flush();
  }
  return (
    <>
      {isOpenElsewhere && <p className="rbs-notice">{findText('storage.openInAnotherTab')}</p>}
      <OpenReportNotice report={parts.openReport} findText={findText} announcer={parts.announcer} />
      <UpdatePrompt
        isUpdateReady={update.isUpdateReady}
        isFileMissing={update.isFileMissing}
        isRunning={status !== 'stopped'}
        findText={findText}
        announcer={parts.announcer}
        onReload={() => void update.reload(beforeReload)}
      />
    </>
  );
}

/** The whole app: the window with the editor, saving and the keyboard layer joined in (12 §6). */
export function AppRoot({ parts }: { parts: AppParts }): ReactNode {
  const { base, storage } = parts;
  const findText = useFindText(parts);
  const editor = useEditor(parts, findText);
  const keyboard = useMemo(() => makeKeyboardParts(editor, parts.announcer), [editor, parts]);
  const saveStatus = (
    <SaveStatus
      appStorage={storage.appStorage}
      findText={findText}
      announcer={parts.announcer}
      onDownload={() => void downloadProject(storage, findText('storage.untitled'))}
    />
  );
  return (
    <>
      <LiveRegions announcer={parts.announcer} />
      <AccessProvider parts={keyboard}>
        <AppWindow
          kernel={base.kernel}
          engine={base.engine}
          run={parts.run}
          project={parts.source}
          storage={storage.appStorage}
          userSettings={parts.userSettings}
          findText={findText}
          languages={LANGUAGE_NAMES}
          announcer={parts.announcer}
          menu={<AppMenu storage={storage} findText={findText} />}
          saveStatus={saveStatus}
          notices={<Notices parts={parts} findText={findText} />}
          palettes={<PaletteBar editor={editor} />}
          workspace={<Workspace editor={editor} />}
        />
      </AccessProvider>
    </>
  );
}
