import { useCallback, useEffect, useState } from 'react';
import { ProjectFileError } from '@rbs/program';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { OpenerProblem } from './open-any-file';
import type { ChooseForSameProject, SameProjectChoice } from './project-files';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';

/** A "Replace it or keep both?" question waiting for the user. */
export type PendingChoice = { title: string; answer: (choice: SameProjectChoice) => void };

/** The plain words for a file that can't be opened. Any other error goes on to the part that reports it. */
export function fileProblemText(error: unknown, findText: FindText): string {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  if (error instanceof OpenerProblem) return error.words;
  throw error;
}

/** Opening a file that is already stored asks "Replace it or keep both?" and waits for the answer. */
export function useSameProjectChoice() {
  const [pendingChoice, setPendingChoice] = useState<PendingChoice>();
  const choose: ChooseForSameProject = (title) =>
    new Promise((resolve) => {
      setPendingChoice({
        title,
        answer: (choice) => {
          setPendingChoice(undefined);
          resolve(choice);
        },
      });
    });
  return { pendingChoice, choose };
}

type MyProjectsParts = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
};

/** The stored projects, and the ids of those that have a backup from before an upgrade (05 §8.1). */
export type ListedProjects = { projects: ProjectSummary[]; backupIds: ReadonlySet<string> };

/** The My Projects list, and a way to run an action that refreshes it and shows file problems. */
export function useMyProjects({ storage, findText, announcer }: MyProjectsParts) {
  const [listed, setListed] = useState<ListedProjects>({ projects: [], backupIds: new Set() });
  const [problemText, setProblemText] = useState('');
  const { pendingChoice, choose } = useSameProjectChoice();

  const refresh = useCallback(async () => {
    const projects = await storage.listProjects();
    setListed({ projects, backupIds: await storage.listUpgradeBackups() });
  }, [storage]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function attempt(action: () => Promise<void>): Promise<void> {
    setProblemText('');
    try {
      await action();
    } catch (error) {
      // The problem is said once through the one announcer, not by a live region of its own (09 §13.1).
      const problem = fileProblemText(error, findText);
      setProblemText(problem);
      announcer.announce(problem, 'assertive');
    }
    await refresh();
  }

  return { listed, pendingChoice, problemText, choose, attempt };
}
