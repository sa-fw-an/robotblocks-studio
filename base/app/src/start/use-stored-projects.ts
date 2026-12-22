import { useEffect, useState } from 'react';
import type { Project } from '@rbs/plugin-api';
import type { ProjectStorage, ProjectSummary } from '../storage/index';

/** Each listed project read from storage, by id, so its card can draw its blocks; undefined while they load.
    A project that can't be read maps to undefined, and its card shows icons instead. */
export function useStoredProjects(
  storage: Pick<ProjectStorage, 'readStoredProject'>,
  projects: readonly ProjectSummary[],
): ReadonlyMap<string, Project | undefined> | undefined {
  const [stored, setStored] = useState<ReadonlyMap<string, Project | undefined>>();
  useEffect(() => {
    // A newer list may finish first, so an older read that ends later is dropped.
    let isCurrent = true;
    void Promise.all(
      projects.map(async (project) => {
        const read = await storage.readStoredProject(project.id);
        return [project.id, read] as const;
      }),
    ).then((entries) => {
      if (isCurrent) setStored(new Map(entries));
    });
    return () => {
      isCurrent = false;
    };
  }, [storage, projects]);
  return stored;
}
