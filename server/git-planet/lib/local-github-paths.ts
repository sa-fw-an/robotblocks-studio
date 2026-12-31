import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DEFAULT_PORT } from '../../config.ts';
import { config } from '../config/git-config.ts';
import { DEFAULT_DATABASE } from './db.ts';
import { httpError } from './http-error.ts';

// Only names GitHub allows too, so a name from a request can never point outside the repos folder.
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;

/** The folder the local stand-in keeps everything in: LOCAL_GITHUB_DIR, or `git-planet/` next to the database. */
export function localGithubDir(): string {
  const chosen = process.env.LOCAL_GITHUB_DIR;
  if (chosen !== undefined && chosen !== '') return chosen;
  const database = process.env.SQLITE_PATH;
  // A database in memory has no folder, so the repos go where the database would be by default.
  const isFile = database !== undefined && database !== '' && database !== ':memory:';
  return join(dirname(isFile ? database : DEFAULT_DATABASE), 'git-planet');
}

/** The organisation the local repos are kept under: ORG_NAME, or `local`. */
export function localOrg(): string {
  return config.org === '' ? 'local' : config.org;
}

/** True for a name a repo may have. */
export function isSafeName(name: string): boolean {
  return SAFE_NAME.test(name) && name !== '.' && name !== '..';
}

/** The folder of a repo's bare git repository, which may not exist yet. */
export function repoFolder(repo: string): string {
  if (!isSafeName(repo)) throw httpError(404, 'Not Found');
  // A copy is pushed from a temporary folder, where a path from the server's own folder would lead nowhere.
  return resolve(localGithubDir(), 'repos', localOrg(), repo);
}

/** The folder of a repo that exists, or a 404 error like GitHub's. */
export function existingRepoFolder(repo: string): string {
  const folder = repoFolder(repo);
  if (!existsSync(folder)) throw httpError(404, 'Not Found');
  return folder;
}

/** The address a local repo shows as its page, like http://localhost:8787/local-github/local/my-song. */
export function localHtmlUrl(repo: string, rest = ''): string {
  const chosen = process.env.PORT;
  const port = chosen === undefined || chosen === '' ? DEFAULT_PORT : chosen;
  return `http://localhost:${port}/local-github/${localOrg()}/${repo}${rest}`;
}
