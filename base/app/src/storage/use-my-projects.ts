import { useCallback, useEffect, useState } from 'react';
import { ProjectFileError } from '@rbs/program';
import type { FindText } from '../find-text';
import type { ChooseForSameProject, SameProjectChoice } from './project-files';
import type { ProjectStorage } from './project-storage';
import type { ProjectSummary } from './project-store';

/** A "Replace it or keep both?" question waiting for the user. */
export type PendingChoice = { title: string; answer: (choice: SameProjectChoice) => void };

// A file that can't be opened shows plain words; any other error goes on to the part that reports it.
function fileProblemText(error: unknown, findText: FindText): string {
  if (error instanceof ProjectFileError) return findText(`storage.fileProblems.${error.problem}`);
  throw error;
}

/** The My Projects list, and a way to run an action that refreshes it and shows file problems. */
export function useMyProjects(storage: ProjectStorage, findText: FindText) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [pendingChoice, setPendingChoice] = useState<PendingChoice>();
  const [problemText, setProblemText] = useState('');

  const refresh = useCallback(async () => {
    setProjects(await storage.listProjects());
  }, [storage]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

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

  async function attempt(action: () => Promise<void>): Promise<void> {
    setProblemText('');
    try {
      await action();
    } catch (error) {
      setProblemText(fileProblemText(error, findText));
    }
    await refresh();
  }

  return { projects, pendingChoice, problemText, choose, attempt };
}
