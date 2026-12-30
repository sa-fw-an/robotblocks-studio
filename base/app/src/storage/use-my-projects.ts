import { useCallback, useEffect, useState } from 'react';
import { ProjectFileError } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { isQuotaError } from './disk-full';
import { OpenerProblem } from './open-any-file';
import type { DeletedProject } from './deleted-projects';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';

/** The plain words for a file that can't be opened, or a full disk. Any other error goes on to the part that reports it. */
export function fileProblemText(error: unknown, findText: FindText): string {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  if (error instanceof OpenerProblem) return error.words;
  if (isQuotaError(error)) return findText('storage.full');
  throw error;
}

/** Up to this many projects are easy to see at a glance; more get a search box. The open one doesn't count. */
export const MOST_WITHOUT_SEARCH = 6;

type MyProjectsParts = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
};

/** The stored projects, the ids of those that have a backup from before an upgrade, and the deleted ones. */
export type ListedProjects = {
  projects: ProjectSummary[];
  backupIds: ReadonlySet<string>;
  deleted: DeletedProject[];
};

const NOTHING_LISTED: ListedProjects = { projects: [], backupIds: new Set(), deleted: [] };

/** The My Projects list, and a way to run an action that refreshes it and shows file problems. */
export function useMyProjects({ storage, findText, announcer }: MyProjectsParts) {
  const [listed, setListed] = useState<ListedProjects>(NOTHING_LISTED);
  const [problemText, setProblemText] = useState('');

  const refresh = useCallback(async () => {
    const projects = await storage.listProjects();
    const backupIds = await storage.listUpgradeBackups();
    setListed({ projects, backupIds, deleted: await storage.listDeletedProjects() });
  }, [storage]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function attempt(action: () => Promise<void>): Promise<void> {
    setProblemText('');
    try {
      await action();
    } catch (error) {
      // The problem is said once through the one announcer, not by a live region of its own.
      const problem = fileProblemText(error, findText);
      setProblemText(problem);
      announcer.announce(problem, 'assertive');
    }
    await refresh();
  }

  return { listed, problemText, attempt };
}
