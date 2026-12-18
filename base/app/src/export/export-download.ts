import { downloadFile } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { fillWords } from '../window/language-files';
import { exportProject } from './export-project';
import type { ExportParts } from './export-project';

/** What a download from outside the Export list needs: the export parts, words, the announcer and notifications. */
export type DownloadParts = {
  exportParts: ExportParts;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  notifications: Pick<NotificationStore, 'notify'>;
};

/** Makes one file with an exporter, by full name, and downloads it. With no list on screen, the one announcer says how it went. */
export async function exportAndDownload(
  parts: DownloadParts,
  exporter: string,
  name: string,
): Promise<void> {
  const say = (key: string) => fillWords(parts.findText(key), { name });
  parts.announcer.announce(say('window.export.working'), 'polite');
  try {
    const untitled = parts.findText('storage.untitled');
    const file = await exportProject(parts.exportParts, exporter, untitled);
    if (file === undefined) return;
    downloadFile(file.fileName, file.bytes, file.type);
    parts.announcer.announce(say('window.export.done'), 'polite');
  } catch (error) {
    parts.notifications.notify({ kind: 'error', words: say('window.export.failed') });
    // A failed exporter is a bug, so after the user is told it still reaches the failure notice and the log.
    window.reportError(error);
  }
}
