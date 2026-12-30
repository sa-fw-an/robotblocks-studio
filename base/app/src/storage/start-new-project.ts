import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { downloadProject } from './download-file';
import type { ProjectStorage } from './project-storage';
import { fileProblemText } from './use-my-projects';

type NewProjectParts = {
  storage: Pick<ProjectStorage, 'newProject' | 'saveToFile'>;
  findText: FindText;
  notifications: Pick<NotificationStore, 'notify'>;
};

/** New, from the project menu or Home. Gives false when the browser is out of space, and offers to download the open project. */
export async function startNewProject(parts: NewProjectParts): Promise<boolean> {
  const { storage, findText } = parts;
  try {
    await storage.newProject();
    return true;
  } catch (error) {
    parts.notifications.notify({
      kind: 'error',
      words: fileProblemText(error, findText),
      action: {
        words: findText('storage.download'),
        act: () => void downloadProject(storage, findText('storage.untitled')),
      },
    });
    return false;
  }
}
