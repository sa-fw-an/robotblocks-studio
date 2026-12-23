import { fileProblemText } from '../storage/use-my-projects';
import type { AppWindowProps } from './app-window-props';

type OpenerProps = Pick<AppWindowProps, 'projectStorage' | 'notifications' | 'findText'>;

/** Opens the project an address names, and says why when it can't. */
export function useStoredOpener({ projectStorage, notifications, findText }: OpenerProps) {
  const warn = (words: string) => {
    notifications.notify({ kind: 'warning', words });
  };
  return {
    tellMissing: () => {
      warn(findText('window.projectNotHere'));
    },
    // Going back to a deleted project needs no words: the user deleted it, so Home just shows.
    openStored: async (id: string): Promise<boolean> => {
      const projects = await projectStorage.listProjects();
      if (!projects.some((project) => project.id === id)) return false;
      try {
        await projectStorage.openProject(id);
        return true;
      } catch (error) {
        warn(fileProblemText(error, findText));
        return false;
      }
    },
  };
}
