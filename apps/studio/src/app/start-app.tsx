import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  connectProgram,
  connectRun,
  loadUserSettings,
  makeAnnouncer,
  makeEditorView,
  makeOpenReport,
} from '@rbs/app';
import { openBrowserDatabase, startProjectStorage, storageName } from '@rbs/app/storage';
import { baseClock } from '@rbs/engine';
import { catalog } from '../catalog';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { APP_VERSION, startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeAppTimer } from './app-timer';
import { AppRoot } from './AppRoot';
import type { AppParts } from './AppRoot';
import { makeOtherTabWarning } from './other-tab-warning';
import { loadPluginWords } from './plugin-words';

// Steps 0 to 2 have only the Logic plugin; sound and the others come with the presets (12 §6).
const CHOSEN_PLUGINS = ['logic'];

function connectRunSource(base: Base) {
  return connectRun({
    engine: base.engine,
    messages: base.kernel.messages,
    readProject: () => base.program.read(),
    findBlock: (fullName) => base.kernel.registry.blocks.get(fullName),
  });
}

// Storage opens the last project once, before the window draws, so it never flashes an empty one (10 §7).
async function startStorage(base: Base, parts: Pick<AppParts, 'source' | 'otherTab'>) {
  const channelName = storageName(location.href);
  const storage = startProjectStorage({
    database: await openBrowserDatabase(channelName),
    program: base.program,
    source: parts.source,
    channelName,
    appVersion: APP_VERSION,
    onOpenElsewhere: () => {
      parts.otherTab.show();
    },
  });
  await storage.openLastProject();
  void keepLoadedFilesOffline();
  return storage;
}

/** Starts the base with the chosen plugins, opens storage and the last project, then draws the app. */
export async function startApp(rootElement: HTMLElement): Promise<void> {
  const shownEditor: AppParts['shownEditor'] = { current: undefined };
  const base = await startBase({
    catalog,
    chosen: CHOSEN_PLUGINS,
    clock: baseClock,
    timer: makeAppTimer(() => shownEditor.current?.feedback.showDueHighlights()),
    reportError: (error) => {
      window.reportError(error);
    },
  });
  const source = connectProgram(base.program, base.kernel.messages);
  const otherTab = makeOtherTabWarning();
  // Made before storage opens the last project, so it hears what that open finds (05 §6).
  const openReport = makeOpenReport(base.kernel.messages);
  const storage = await startStorage(base, { source, otherTab });
  const parts: AppParts = {
    base,
    source,
    storage,
    userSettings: await loadUserSettings(storage.appStorage),
    run: connectRunSource(base),
    view: makeEditorView(),
    announcer: makeAnnouncer(),
    otherTab,
    openReport,
    pluginWords: await loadPluginWords(CHOSEN_PLUGINS, ['en']),
    shownEditor,
  };
  createRoot(rootElement).render(
    <StrictMode>
      <AppRoot parts={parts} />
    </StrictMode>,
  );
}
