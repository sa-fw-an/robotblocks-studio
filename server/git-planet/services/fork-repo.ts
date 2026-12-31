import { randomUUID } from 'node:crypto';
import { fieldOf } from '../../json.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import type { GitHost } from '../lib/git-host.ts';
import { statusOf } from '../lib/http-error.ts';
import { createMetaData } from '../lib/meta-data.ts';
import { getRepoJson } from '../lib/repo-file.ts';
import { orUndoRepo } from './undo-new-repo.ts';

/** What a new fork gives back: its repo, its save (encoded for the app) and its description. */
export type Fork = { repoName: string; projectData: string; description: string };

/** How a fork's name starts until its owner gives it one of its own. */
export const UNNAMED_FORK = 'Remix of ';

// Forks made before the app said remix are still named this way.
const OLD_UNNAMED_FORK = 'Fork of ';

/** True while a fork has only the name it was made with. */
export function isUnnamedFork(name: string): boolean {
  return name.startsWith(UNNAMED_FORK) || name.startsWith(OLD_UNNAMED_FORK);
}

/** The metaData.json of a fork, which says where it came from. */
export function makeForkMeta(originalRepoUrl: string, originalMeta: unknown, projectName: string) {
  const theme = fieldOf(originalMeta, 'theme');
  return {
    ...createMetaData(typeof theme === 'string' ? theme : 'default', projectName),
    forkedFrom: originalRepoUrl,
  };
}

// A fork of a fork of a fork would soon have a name too long for a folder.
const MOST_KEPT_NAME_CHARS = 100;

/** The start of a fork's name: the original's, cut when it is long. */
export function shortName(repo: string): string {
  return repo.slice(0, MOST_KEPT_NAME_CHARS);
}

/** A save as the app reads it from a new fork: encoded the way getProjectData encodes an older repo's save. */
export function encodeSave(text: string): string {
  return Buffer.from(encodeURIComponent(text)).toString('base64');
}

// A project whose stage draws nothing has no picture.
async function findPicture(host: GitHost, repo: string): Promise<string | undefined> {
  try {
    return (await host.getFile(repo, 'thumbnail.png')).base64;
  } catch (error) {
    if (statusOf(error) === 404) return undefined;
    throw error;
  }
}

/** Copies a project's newest save, and its picture, into a new repo of its own. */
export async function forkRepo(originalRepo: string, projectName: string): Promise<Fork> {
  const host = getGitHost();
  const save = await host.getFile(originalRepo, 'projectData.json');
  const originalMeta = await getRepoJson(host, originalRepo, 'metaData.json');
  const meta = makeForkMeta(host.repoUrl(originalRepo), originalMeta, projectName);
  const newName = `fork-${shortName(originalRepo)}-${randomUUID()}`;
  const { name: repoName } = await host.createRepo(newName, `Fork of ${originalRepo}`);
  // The save goes over as it is: each time it is opened and packed again is one more copy in memory.
  const picture = await findPicture(host, originalRepo);
  const files = {
    'projectData.json': save.base64,
    'metaData.json': Buffer.from(JSON.stringify(meta)).toString('base64'),
    ...(picture === undefined ? {} : { 'thumbnail.png': picture }),
  };
  return orUndoRepo(repoName, async () => {
    // One after the other, so when one fails no other is still being written.
    for (const [path, base64] of Object.entries(files)) {
      await host.putFile(repoName, { path, message: `Add ${path}`, base64 });
    }
    const description = await host.getDescription(originalRepo);
    return { repoName, projectData: encodeSave(save.text), description };
  });
}
