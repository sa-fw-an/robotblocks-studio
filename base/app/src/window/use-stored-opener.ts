import { ProjectFileError } from '@rbs/program';
import type { AppWindowProps } from './app-window-props';

type OpenerProps = Pick<AppWindowProps, 'projectStorage' | 'notifications' | 'findText'>;

/** Opens the project an address names, and says why when it can't. */
export function useStoredOpener({ projectStorage, notifications, findText }: OpenerProps) {
  const warn = (key: string) => {
    notifications.notify({ kind: 'warning', words: findText(key) });
  };
  return {
    tellMissing: () => {
      warn('window.projectNotHere');
    },
    // Going back to a deleted project needs no words: the user deleted it, so Home just shows.
    openStored: async (id: string): Promise<boolean> => {
      const projects = await projectStorage.listProjects();
      if (!projects.some((project) => project.id === id)) return false;
      try {
        await projectStorage.openProject(id);
        return true;
      } catch (error) {
        if (!(error instanceof ProjectFileError)) throw error;
        warn(`storage.fileProblems.${error.problem}`);
        return false;
      }
    },
  };
}
