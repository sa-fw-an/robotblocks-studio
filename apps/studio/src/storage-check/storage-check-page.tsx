import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { connectProgram, makeFindText } from '@rbs/app';
import type { ProjectSource } from '@rbs/app';
import {
  downloadFile,
  MyProjects,
  openBrowserDatabase,
  SaveStatus,
  startProjectStorage,
  storageName,
  UpdatePrompt,
} from '@rbs/app/storage';
import type { Database } from '@rbs/app/storage';
import appWords from '@rbs/app/text/en.json';
import { baseClock } from '@rbs/engine';
import type { EditStep } from '@rbs/plugin-api';
import { catalog } from '../catalog';
import { useAppUpdate } from '../offline/app-update';
import { keepLoadedFilesOffline } from '../offline/keep-files-offline';
import { startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeWorkerTimer } from '../wake-up-timer';
import words from './text/en.json';

const APP_VERSION = '0.1.0';
const findText = makeFindText({}, appWords);

function addPrintBlock(): EditStep {
  const id = `b_${crypto.randomUUID()}`;
  return {
    label: words.addBlock,
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'logic.print', slots: { value: 'hello' } } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}

type PageParts = { base: Base; source: ProjectSource; database: Database };

// Starts the storage part once, and remembers when the project is open in another tab.
function useStorage({ base, source, database }: PageParts) {
  const [isOpenElsewhere, setIsOpenElsewhere] = useState(false);
  const [storage] = useState(() =>
    startProjectStorage({
      database,
      program: base.program,
      source,
      channelName: storageName(location.href),
      appVersion: APP_VERSION,
      onOpenElsewhere: () => {
        setIsOpenElsewhere(true);
      },
    }),
  );
  useEffect(() => {
    void storage.openLastProject().then(keepLoadedFilesOffline);
  }, [storage]);
  async function downloadProject(): Promise<void> {
    const file = await storage.saveToFile(findText('storage.untitled'));
    downloadFile(file.fileName, file.bytes, 'application/zip');
  }
  return { storage, isOpenElsewhere, downloadProject };
}

// A test page for saving and offline: the real storage part with the Logic plugin, before the full app exists (12 §6).
function StorageCheck(parts: PageParts) {
  const { source } = parts;
  const { storage, isOpenElsewhere, downloadProject } = useStorage(parts);
  const project = useSyncExternalStore(
    (listener) => source.subscribe(listener),
    () => source.read(),
  );
  const update = useAppUpdate();

  return (
    <main>
      <h1>{words.title}</h1>
      <SaveStatus
        appStorage={storage.appStorage}
        findText={findText}
        onDownload={() => void downloadProject()}
      />
      {isOpenElsewhere && <p role="alert">{findText('storage.openInAnotherTab')}</p>}
      <UpdatePrompt
        isUpdateReady={update.isUpdateReady}
        isFileMissing={update.isFileMissing}
        isRunning={false}
        findText={findText}
        onReload={() => void update.reload(() => storage.flush())}
      />
      <p>{`${words.blocks} ${Object.keys(project.blocks).length}`}</p>
      <button
        type="button"
        onClick={() => {
          source.apply(addPrintBlock());
        }}
      >
        {words.addBlock}
      </button>
      <MyProjects storage={storage} findText={findText} onOpened={() => undefined} />
    </main>
  );
}

async function startPage(): Promise<void> {
  const root = document.getElementById('storage-check');
  if (root === null) throw new Error('storage-check.html has no #storage-check element');
  document.title = words.title;
  const base = await startBase({
    catalog,
    chosen: ['logic'],
    clock: baseClock,
    timer: makeWorkerTimer(),
    reportError: (error) => {
      window.reportError(error);
    },
  });
  const source = connectProgram(base.program, base.kernel.messages);
  const database = await openBrowserDatabase(storageName(location.href));
  createRoot(root).render(<StorageCheck base={base} source={source} database={database} />);
}

void startPage();
