import type { Project } from './project';

/** True until the first change to a new project, so nothing the user made is in it. Its blocks, if any, are its first blocks. */
export function isUntouchedProject(project: Project): boolean {
  // A project that doesn't say when it was made may hold anything, so it never counts.
  if (project.title !== '' || project.created === '') return false;
  return project.modified === project.created;
}
