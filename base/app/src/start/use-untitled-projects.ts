import { useEffect, useState } from 'react';
import { isBlankProject } from '../storage/blank-project';
import type { ProjectStorage, ProjectSummary } from '../storage/index';

/** Whether each listed project with no title is blank, by id; undefined until the first ones are read. A project with a
    title is never blank, so it isn't read. */
export function useUntitledProjects(
  storage: Pick<ProjectStorage, 'readStoredProject'>,
  projects: readonly ProjectSummary[],
): ReadonlyMap<string, boolean> | undefined {
  const [isBlank, setIsBlank] = useState<ReadonlyMap<string, boolean>>();
  useEffect(() => {
    // A newer list may finish first, so an older read that ends later is dropped.
    let isCurrent = true;
    const untitled = projects.filter((project) => project.title === '');
    void Promise.all(
      untitled.map(async ({ id }) => {
        const project = await storage.readStoredProject(id);
        return [id, project !== undefined && isBlankProject(project)] as const;
      }),
    ).then((entries) => {
      if (isCurrent) setIsBlank(new Map(entries));
    });
    return () => {
      isCurrent = false;
    };
  }, [storage, projects]);
  return isBlank;
}
