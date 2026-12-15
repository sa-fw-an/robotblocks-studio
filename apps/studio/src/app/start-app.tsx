import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  connectProgram,
  connectRun,
  loadUserSettings,
  makeAnnouncer,
  makeEditorState,
  makeNotificationStore,
  makeEditorView,
  makeOpenReport,
  makeToolStore,
  readBaseSettings,
  showDueVisuals,
  watchInstallOffer,
} from '@rbs/app';
import type { ToolStore } from '@rbs/app';
import {
  makeAssetStore,
  openBrowserDatabase,
  readUserSettings,
  startProjectStorage,
  storageName,
} from '@rbs/app/storage';
import type { Database } from '@rbs/app/storage';
import { baseClock } from '@rbs/engine';
import { choosePlugins } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { catalog } from '../catalog';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { readCustomPresets, readPresetChoice } from '../presets/preset-choice';
import { DEFAULT_PRESET_ID, findPreset } from '../presets/shipped-presets';
import { APP_VERSION, startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeAppTimer } from './app-timer';
import { AppRoot } from './AppRoot';
import type { AppParts } from './AppRoot';
import { followCurrentEngine } from './current-engine';
import { startLanguageWords } from './language-words';
import { OFFERED_LANGUAGES } from './offered-languages';
import { makeOtherTabWarning } from './other-tab-warning';
import { makePluginOffer } from './plugin-offer';
import { makePluginSet } from './plugin-set';
import type { PluginSet, PluginSetView } from './plugin-set';
import { withPresetUnderneath } from './settings-with-preset';

type Opened = { database: Database; channelName: string };

function connectRunSource(base: Base, pluginSet: PluginSet) {
  const run = connectRun({
    engine: followCurrentEngine(pluginSet),
    // The base's listeners stay across rebuilds, so the first Kernel's messages always work.
    messages: base.kernel.messages,
    readProject: () => base.program.read(),
    findBlock: (fullName) => pluginSet.read().base.kernel.registry.blocks.get(fullName),
  });
  // A tool's api.tools.play presses this same Play, so it prepares and starts the run the same way.
  base.setPlayer(run.play);
  return run;
}

// Storage opens the last project once, before the window draws, so it never flashes an empty one.
async function startStorage(
  base: Base,
  opened: Opened,
  parts: Pick<AppParts, 'source' | 'otherTab'>,
) {
  const storage = startProjectStorage({
    database: opened.database,
    program: base.program,
    source: parts.source,
    channelName: opened.channelName,
    appVersion: APP_VERSION,
    onOpenElsewhere: () => {
      parts.otherTab.show();
    },
    messages: base.kernel.messages,
  });
  await storage.openLastProject();
  base.setStorage({
    saveFile: () => storage.saveFile(),
    readFile: (bytes) => storage.readFile(bytes),
  });
  void keepLoadedFilesOffline();
  // At start, before any edit, no undo step can still need a file the projects no longer use.
  void storage.cleanUpUnusedFiles();
  return storage;
}

function startPluginSet(
  first: PluginSetView,
  storage: AppParts['storage'],
  storedSettings: AppParts['userSettings'],
) {
  return makePluginSet({
    first,
    userSettings: storedSettings,
    // The rebuild stops the run itself; waiting changes are saved first.
    beforeRebuild: () => storage.flush(),
    afterRebuild: () => void keepLoadedFilesOffline(),
  });
}

// The opener and the shower stay with the base across rebuilds, so plugins' api.tools always reaches them.
function startToolStore(base: Base): ToolStore {
  const toolStore = makeToolStore();
  base.setToolOpener(toolStore.open);
  base.setBlockShower(toolStore.showBlock);
  return toolStore;
}

// Everything the app root needs once the base has started. Storage opens the last project here.
async function startParts(
  first: PluginSetView,
  opened: Opened,
  early: Pick<AppParts, 'announcer' | 'notifications' | 'installOffer'>,
): Promise<AppParts> {
  const base = first.base;
  const source = connectProgram(base.program, base.kernel.messages);
  const otherTab = makeOtherTabWarning();
  // Made before storage opens the last project, so they hear what that open finds.
  const openReport = makeOpenReport(base.kernel.messages);
  const offer = makePluginOffer(base.kernel.messages, () => base.program.read());
  const storage = await startStorage(base, opened, { source, otherTab });
  const storedSettings = await loadUserSettings(storage.appStorage);
  const pluginSet = startPluginSet(first, storage, storedSettings);
  const userSettings = withPresetUnderneath(storedSettings, pluginSet);
  const { language } = readBaseSettings(userSettings.read(), Object.keys(OFFERED_LANGUAGES));
  return {
    toolStore: startToolStore(base),
    pluginSet,
    source,
    storage,
    userSettings,
    run: connectRunSource(base, pluginSet),
    view: makeEditorView(),
    ...early,
    otherTab,
    openReport,
    offer,
    // Every plugin's words, so the Plugins screen can name plugins that are off.
    languageWords: await startLanguageWords(
      catalog.map((entry) => entry.info.name),
      language,
    ),
    editorState: makeEditorState({
      source,
      messages: base.kernel.messages,
      takeDueHighlights: () => pluginSet.read().base.engine.takeDueHighlights(),
      viewStates: storage.appStorage,
    }),
  };
}

// A plugin changes a user setting only once the app is drawn, since a user acts on it.
function changesUserSettings(started: { parts?: AppParts }) {
  return (name: string, value: PlainValue): void => {
    if (started.parts === undefined) throw new Error('The app is still starting');
    void started.parts.userSettings.change(name, value);
  };
}

// The Engine of the newest rebuild, since each rebuild makes a new one.
function showHiddenTabVisuals(parts: AppParts | undefined): void {
  if (parts === undefined) return;
  showDueVisuals(parts.pluginSet.read().base.engine, parts.editorState.feedback);
}

/** Reads the chosen preset, starts the base with its plugins, opens storage and the last project, then draws the app. */
export async function startApp(rootElement: HTMLElement): Promise<void> {
  // The browser may offer to install before anything else is ready, so the app listens first.
  const installOffer = watchInstallOffer(window);
  const channelName = storageName(location.href);
  const database = await openBrowserDatabase(channelName);
  // The preset choice is stored with the user's settings, and picks the plugins to start.
  const firstValues = await readUserSettings(database);
  const choice = readPresetChoice(firstValues);
  const preset = findPreset(choice.presetId ?? DEFAULT_PRESET_ID, readCustomPresets(firstValues));
  // The timer is made before the base and the editor state after it, so a tick finds the state here.
  const started: { parts?: AppParts } = {};
  // Made before the base, so plugins can speak and notify from their start.
  const announcer = makeAnnouncer();
  const notifications = makeNotificationStore(announcer);
  const base = await startBase({
    catalog,
    chosen: choosePlugins(preset, choice.changes),
    presetSettings: preset.settings,
    readUserValues: () => started.parts?.userSettings.read() ?? firstValues,
    changeUserSetting: changesUserSettings(started),
    clock: baseClock,
    timer: makeAppTimer(() => {
      showHiddenTabVisuals(started.parts);
    }),
    announce: announcer.announce,
    notify: notifications.notify,
    assets: makeAssetStore(database),
    reportError: (error) => {
      window.reportError(error);
    },
  });
  const parts = await startParts(
    { base, preset, changes: choice.changes },
    { database, channelName },
    { announcer, notifications, installOffer },
  );
  started.parts = parts;
  createRoot(rootElement).render(
    <StrictMode>
      <AppRoot parts={parts} />
    </StrictMode>,
  );
}
