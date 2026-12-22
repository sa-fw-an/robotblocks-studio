import { useCallback, useSyncExternalStore } from 'react';
import type { Project } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';

/** The project now. Draws again after every change, since each edit step makes a new project object. */
export function useProject(project: Pick<ProjectSource, 'read' | 'subscribe'>): Project {
  const subscribe = useCallback((listener: () => void) => project.subscribe(listener), [project]);
  return useSyncExternalStore(subscribe, () => project.read());
}
