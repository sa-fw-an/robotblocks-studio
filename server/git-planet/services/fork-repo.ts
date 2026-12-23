import { randomUUID } from 'node:crypto';
import { fieldOf } from '../../json.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { createMetaData, generateKey, hashKey } from '../lib/hash.ts';
import { getRepoJson } from '../lib/repo-file.ts';

/** What a new fork gives back: its repo, its owner key, its save (encoded for the app) and its description. */
export type Fork = { repoName: string; key: string; projectData: string; description: string };

/** The names a fork is made with: its maker's and its own. */
export type ForkNames = { creatorName: string; projectName: string };

/** How a fork's name starts until its owner gives it one of its own. */
export const UNNAMED_FORK = 'Fork of ';

/** The metaData.json of a fork: a new owner key, and where it came from. */
export function makeForkMeta(originalRepoUrl: string, originalMeta: unknown, names: ForkNames) {
  const key = generateKey();
  const theme = fieldOf(originalMeta, 'theme');
  const meta = {
    ...createMetaData(
      hashKey(key),
      typeof theme === 'string' ? theme : 'default',
      names.projectName,
      names.creatorName,
    ),
    forkedFrom: originalRepoUrl,
  };
  return { key, meta };
}

// A fork of a fork of a fork would soon have a name too long for a folder.
const MOST_KEPT_NAME_CHARS = 100;

/** The start of a fork's name: the original's, cut when it is long. */
export function shortName(repo: string): string {
  return repo.slice(0, MOST_KEPT_NAME_CHARS);
}

/** Copies a project's newest save into a new repo of its own, with a new owner key. */
export async function forkRepo(originalRepo: string, names: ForkNames): Promise<Fork> {
  const host = getGitHost();
  const save = await host.getFile(originalRepo, 'projectData.json');
  const originalMeta = await getRepoJson(host, originalRepo, 'metaData.json');
  const { key, meta } = makeForkMeta(host.repoUrl(originalRepo), originalMeta, names);
  const repoName = `fork-${shortName(originalRepo)}-${randomUUID()}`;
  await host.createRepo(repoName, `Fork of ${originalRepo}`);
  // The save goes over as it is: each time it is opened and packed again is one more copy in memory.
  const files = {
    'projectData.json': save.base64,
    'metaData.json': Buffer.from(JSON.stringify(meta)).toString('base64'),
  };
  await Promise.all(
    Object.entries(files).map(([path, base64]) =>
      host.putFile(repoName, { path, message: `Add ${path}`, base64 }),
    ),
  );
  // Encoded the way getProjectData encodes an older repo's save, so the app decodes it the same way.
  const encodedProjectData = Buffer.from(encodeURIComponent(save.text)).toString('base64');
  const description = await host.getDescription(originalRepo);
  return { repoName, key, projectData: encodedProjectData, description };
}
