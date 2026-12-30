import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  connectProgram,
  connectRun,
  keepUserSettings,
  makeAnnouncer,
  makeEditorState,
  makeNotificationStore,
  makeServerConnector,
  makeEditorView,
  makeOpenReport,
  makePeopleStore,
  makeToolStore,
  readBaseSettings,
  readProjectInAddress,
  showDueVisuals,
  watchInstallOffer,
} from '@rbs/app';
import type { PeopleStore } from '@rbs/app';
import {
  makeAssetStore,
  openBrowserDatabase,
  readUserSettings,
  startProjectStorage,
  storageName,
} from '@rbs/app/storage';
import type { Database } from '@rbs/app/storage';
import { baseClock } from '@rbs/engine';
import {
  choosePlugins,
  findNeedsThatAreOff,
  keepPluginsOff,
  listReplaceKeepers,
  turnPluginsOn,
} from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { catalog } from '../catalog';
import { presetValuesByFullName } from '../joined-settings';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { PRESET_CHANGES_KEY, readCustomPresets, readPresetChoice } from '../presets/preset-choice';
import { findFirstBlocks } from '../presets/first-blocks';
import { DEFAULT_PRESET_ID, findPreset } from '../presets/shipped-presets';
import { APP_VERSION, startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeAppTimer } from './app-timer';
import { AppRoot } from './AppRoot';
import type { AppParts } from './AppRoot';
import { followCurrentEngine } from './current-engine';
import { connectToServer } from './connect-to-server';
import { startLanguageWords } from './language-words';
import type { LanguageWords } from './language-words';
import { OFFERED_LANGUAGES } from './offered-languages';
import { makeOtherTabWarning } from './other-tab-warning';
import { makePluginOffer } from './plugin-offer';
import { CATALOG_INFOS } from './PluginsSettings';
import { makePluginSet } from './plugin-set';
import type { PluginSet, PluginSetView } from './plugin-set';
import { withPresetUnderneath } from './settings-with-preset';
import { showStartFailure } from './start-failure';
import { findLinkPlugins } from './start-flow';
import { waitForWords } from './waiting-notifications';

type Opened = { database: Database; channelName: string };

function connectRunSource(base: Base, pluginSet: PluginSet) {
  const engine = followCurrentEngine(pluginSet);
  const run = connectRun({
    engine,
    // The base's listeners stay across rebuilds, so the first Kernel's messages always work.
    messages: base.kernel.messages,
    readProject: () => base.program.read(),
    findBlock: (fullName) => pluginSet.read().base.kernel.registry.blocks.get(fullName),
  });
  // A tool's api.tools.play presses this same Play, so it prepares and starts the run the same way.
  base.setRunner({
    ...run,
    stop: () => {
      engine.stop();
    },
    resume: () => {
      engine.resume();
    },
  });
  return run;
}

function firstBlocksFor({ base, preset }: PluginSetView) {
  const pluginsOn = base.kernel.plugins.map(({ info }) => info.name);
  return findFirstBlocks(preset.id, pluginsOn);
}

// Storage opens the last project once, before the window draws, so it never flashes an empty one.
async function startStorage(
  base: Base,
  opened: Opened,
  parts: Pick<AppParts, 'source' | 'otherTab'> & {
    setNow: () => PluginSetView;
    notify: AppParts['waitingNotifications']['notify'];
  },
) {
  const storage = startProjectStorage({
    database: opened.database,
    program: base.program,
    source: parts.source,
    channelName: opened.channelName,
    appVersion: APP_VERSION,
    onOpenElsewhere: () => {
      parts.otherTab.show(true);
    },
    onOpenOnlyHere: () => {
      parts.otherTab.show(false);
    },
    messages: base.kernel.messages,
    replaceKeepers: () => listReplaceKeepers(parts.setNow().base.kernel.registry),
    firstBlocks: () => firstBlocksFor(parts.setNow()),
  });
  const problem = await storage.openLastProject(readProjectInAddress());
  // The words are still loading, so this holds the text key until they arrive.
  if (problem !== undefined) {
    parts.notify({ kind: 'warning', words: `storage.fileProblems.${problem}` });
  }
  base.setStorage({
    saveFile: () => storage.saveFile(),
    readFile: (bytes) => storage.readFile(bytes),
    openAsNew: (projectText) => storage.openAsNew(projectText),
    replaceOpen: (projectText) => storage.replaceOpen(projectText),
  });
  void keepLoadedFilesOffline();
  // At start, before any edit, no undo step can still need a file the projects no longer use.
  void storage.cleanUp();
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
    beforeRebuild: () => storage.saveInBackground(),
    afterRebuild: () => {
      // A project nobody has changed yet starts again with blocks that suit the new set.
      void storage.giveFirstBlocks();
      void keepLoadedFilesOffline();
    },
  });
}

type StoredValues = Readonly<Record<string, PlainValue>>;

// Made before the base and kept in the app root's parts. The words started loading at the same time.
type EarlyParts = Pick<
  AppParts,
  | 'announcer'
  | 'notifications'
  | 'waitingNotifications'
  | 'installOffer'
  | 'toolStore'
  | 'serverConnector'
> & {
  people: PeopleStore;
  storedValues: StoredValues;
  // The plugins that open the link in the page's address.
  linkPlugins: string[];
  languageWords: Promise<LanguageWords>;
};

// Everything the app root needs once the base has started. Storage opens the last project here.
async function startParts(
  first: PluginSetView,
  opened: Opened,
  early: EarlyParts,
): Promise<AppParts> {
  const { storedValues, linkPlugins, languageWords, people, ...shared } = early;
  const { notify } = early.waitingNotifications;
  const base = first.base;
  const source = connectProgram(base.program, base.kernel.messages);
  const otherTab = makeOtherTabWarning();
  // Made before storage opens the last project, so they hear what that open finds.
  const openReport = makeOpenReport(base.kernel.messages);
  const offer = makePluginOffer(base.kernel.messages, () => base.program.read());
  // Storage starts before the plugin set, so until then the first set is the one in use.
  const late: { pluginSet?: PluginSet } = {};
  const setNow = () => late.pluginSet?.read() ?? first;
  const storage = await startStorage(base, opened, { source, otherTab, setNow, notify });
  const storedSettings = keepUserSettings(storage.appStorage, storedValues);
  const pluginSet = startPluginSet(first, storage, storedSettings);
  // What a link turned on stays on, so a reload of its project or room still has it.
  if (linkPlugins.length > 0) void storedSettings.change(PRESET_CHANGES_KEY, first.changes);
  late.pluginSet = pluginSet;
  return {
    pluginSet,
    source,
    storage,
    userSettings: withPresetUnderneath(storedSettings, pluginSet),
    run: connectRunSource(base, pluginSet),
    view: makeEditorView(),
    ...shared,
    otherTab,
    openReport,
    offer,
    languageWords: await languageWords,
    editorState: makeEditorState({
      people,
      source,
      messages: base.kernel.messages,
      takeDueHighlights: () => pluginSet.read().base.engine.takeDueHighlights(),
      loopedBlock: () => pluginSet.read().base.engine.loopedBlock(),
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

// Every plugin's words, so the Plugins screen can name plugins that are off. The preset's language sits under the user's.
function startWords(storedValues: StoredValues, preset: Preset): Promise<LanguageWords> {
  const values = { ...presetValuesByFullName(preset.settings), ...storedValues };
  const { language } = readBaseSettings(values, Object.keys(OFFERED_LANGUAGES));
  return startLanguageWords(
    catalog.map((entry) => entry.info.name),
    language,
  );
}

// The timer is made before the base and the editor state after it, so a tick finds the state in `started`.
function startFirstBase(
  first: Omit<PluginSetView, 'base'>,
  database: Database,
  early: EarlyParts,
  started: { parts?: AppParts },
): Promise<Base> {
  return startBase({
    catalog,
    chosen: choosePlugins(first.preset, first.changes),
    presetSettings: first.preset.settings,
    readUserValues: () => started.parts?.userSettings.read() ?? early.storedValues,
    changeUserSetting: changesUserSettings(started),
    clock: baseClock,
    timer: makeAppTimer(() => {
      showHiddenTabVisuals(started.parts);
    }),
    announce: early.announcer.announce,
    notify: early.waitingNotifications.notify,
    openTool: early.toolStore.open,
    showBlock: early.toolStore.showBlock,
    showPalette: early.toolStore.showPalette,
    openSettings: early.toolStore.openSettings,
    assets: makeAssetStore(database),
    reportError: (error) => {
      window.reportError(error);
    },
    serverConnection: early.serverConnector,
    people: early.people,
  });
}

// The preset and changes to start with. A plugin that a link in the address needs is turned on, or the link would do nothing.
function firstChoice(
  storedValues: StoredValues,
  linkPlugins: string[],
): Omit<PluginSetView, 'base'> {
  const choice = readPresetChoice(storedValues);
  const preset = findPreset(choice.presetId ?? DEFAULT_PRESET_ID, readCustomPresets(storedValues));
  const changes = keepPluginsOff(CATALOG_INFOS, preset, choice.changes);
  // What they need comes back on too, or a need turned off would turn them off again at the next start.
  const on = choosePlugins(preset, changes);
  const needs = linkPlugins.flatMap((plugin) => findNeedsThatAreOff(CATALOG_INFOS, on, plugin));
  return { preset, changes: turnPluginsOn(preset, changes, [...linkPlugins, ...needs]) };
}

/** Reads the chosen preset, starts the base with its plugins, opens storage and the last project, then draws the app. */
export async function startApp(rootElement: HTMLElement): Promise<void> {
  // The browser may offer to install before anything else is ready, so the app listens first.
  const installOffer = watchInstallOffer(window);
  const channelName = storageName(location.href);
  const database = await openBrowserDatabase(channelName);
  // The preset choice is stored with the user's settings, and picks the plugins to start.
  const storedValues = await readUserSettings(database);
  const linkPlugins = findLinkPlugins(CATALOG_INFOS, location.search);
  const first = firstChoice(storedValues, linkPlugins);
  // Made before the base, so plugins can speak, notify and open tools from their start.
  const announcer = makeAnnouncer();
  const notifications = makeNotificationStore(announcer);
  const early: EarlyParts = {
    announcer,
    notifications,
    waitingNotifications: waitForWords(notifications.notify),
    installOffer,
    toolStore: makeToolStore(),
    serverConnector: makeServerConnector(),
    people: makePeopleStore(),
    storedValues,
    linkPlugins,
    // The words load while the base starts, since they need only the stored settings.
    languageWords: startWords(storedValues, first.preset),
  };
  const started: { parts?: AppParts } = {};
  connectToServer(early.serverConnector);
  const base = await startFirstBase(first, database, early, started);
  const parts = await startParts({ base, ...first }, { database, channelName }, early);
  started.parts = parts;
  const root = createRoot(rootElement, {
    // No part caught it, so React has emptied the page. The words go in the body: React may empty its own element again.
    onUncaughtError: (error) => {
      showStartFailure(document.body);
      window.reportError(error);
    },
  });
  root.render(
    <StrictMode>
      <AppRoot parts={parts} />
    </StrictMode>,
  );
}
