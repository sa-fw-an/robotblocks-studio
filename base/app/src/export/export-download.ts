import { downloadFile } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { fillWords } from '../window/language-files';
import { exportProject } from './export-project';
import type { ExportParts, ExportWatch } from './export-project';

/** What a download from outside the Export list needs: the export parts, words, the announcer and notifications. */
export type DownloadParts = {
  exportParts: ExportParts;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  notifications: Pick<NotificationStore, 'notify' | 'dismiss' | 'showProgress'>;
};

// The bar shows at the exporter's first `showProgress`, so a quick export shows none.
function watchExport(parts: DownloadParts, name: string) {
  const canceller = new AbortController();
  const { notifications } = parts;
  let shown: number | undefined;
  const hide = () => {
    if (shown !== undefined) notifications.dismiss(shown);
  };
  const cancel = () => {
    canceller.abort();
    hide();
    const words = fillWords(parts.findText('window.export.cancelled'), { name });
    parts.announcer.announce(words, 'polite');
  };
  const watch: ExportWatch = {
    signal: canceller.signal,
    showProgress: (share) => {
      shown ??= notifications.notify({
        kind: 'info',
        words: fillWords(parts.findText('window.export.working'), { name }),
        action: { words: parts.findText('window.export.cancel'), act: cancel },
        progress: 0,
      });
      notifications.showProgress(shown, share);
    },
  };
  return { watch, hide };
}

/** Makes one file with an exporter, by full name, and downloads it. With no list on screen, the one announcer says how it went. */
export async function exportAndDownload(
  parts: DownloadParts,
  exporter: string,
  name: string,
): Promise<void> {
  const say = (key: string) => fillWords(parts.findText(key), { name });
  parts.announcer.announce(say('window.export.working'), 'polite');
  const { watch, hide } = watchExport(parts, name);
  try {
    const untitled = parts.findText('storage.untitled');
    const file = await exportProject(parts.exportParts, exporter, untitled, watch);
    if (file === undefined || watch.signal.aborted) return;
    downloadFile(file.fileName, file.contents, file.contents.type);
    parts.announcer.announce(say('window.export.done'), 'polite');
  } catch (error) {
    parts.notifications.notify({ kind: 'error', words: say('window.export.failed') });
    // A failed exporter is a bug, so after the user is told it still reaches the failure notice and the log.
    window.reportError(error);
  } finally {
    hide();
  }
}
