import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { statusOf } from './http-error.ts';
import { runGit } from './run-git.ts';

// Commits made here say who made them, the same each time, so git never asks.
const AUTHOR = {
  GIT_AUTHOR_NAME: 'Planet',
  GIT_AUTHOR_EMAIL: 'planet@localhost',
  GIT_COMMITTER_NAME: 'Planet',
  GIT_COMMITTER_EMAIL: 'planet@localhost',
};

/** Runs git on the bare repo in `gitDir`, and gives back what it printed, without the last line break. */
export async function git(
  gitDir: string,
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<string> {
  const printed = await runGit([`--git-dir=${gitDir}`, ...args], { ...AUTHOR, ...env });
  return printed.toString().replace(/\n$/, '');
}

/** Runs git and gives back what it printed as bytes, for files that are not text, like pictures and zips. */
export function gitBytes(gitDir: string, args: string[]): Promise<Buffer> {
  return runGit([`--git-dir=${gitDir}`, ...args]);
}

/** The commit sha a branch points at, or undefined when it has no commits yet. */
export async function branchSha(gitDir: string, branch: string): Promise<string | undefined> {
  const sha = await git(gitDir, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).catch(
    emptyUnlessBusy,
  );
  return sha === '' ? undefined : sha;
}

// A bare repo has no folder of files to edit, so the new file goes through a throwaway index into a new commit.
/** Commits one file with `content` at `path` on `branch`, on top of its newest commit. */
export async function commitFile(
  gitDir: string,
  file: { path: string; content: Buffer; message: string; branch: string },
): Promise<void> {
  const workFolder = mkdtempSync(join(tmpdir(), 'planet-commit-'));
  try {
    const contentPath = join(workFolder, 'content');
    writeFileSync(contentPath, file.content);
    const blob = await git(gitDir, ['hash-object', '-w', contentPath]);
    const index = { GIT_INDEX_FILE: join(workFolder, 'index') };
    const parent = await branchSha(gitDir, file.branch);
    await git(
      gitDir,
      parent === undefined ? ['read-tree', '--empty'] : ['read-tree', parent],
      index,
    );
    await git(
      gitDir,
      ['update-index', '--add', '--cacheinfo', `100644,${blob},${file.path}`],
      index,
    );
    const tree = await git(gitDir, ['write-tree'], index);
    const parentArgs = parent === undefined ? [] : ['-p', parent];
    const commit = await git(gitDir, ['commit-tree', tree, ...parentArgs, '-m', file.message]);
    // The old value makes git refuse if the branch moved meanwhile; empty means it must not exist yet.
    await git(gitDir, ['update-ref', `refs/heads/${file.branch}`, commit, parent ?? '']);
  } finally {
    rmSync(workFolder, { recursive: true, force: true });
  }
}

/** For a git call that fails when what it asks for is not there: gives ''. A busy server says nothing about
 * that, so its error goes on, and a project never seems gone while git is only waiting. */
export function emptyUnlessBusy(error: unknown): string {
  if (statusOf(error) === 503) throw error;
  return '';
}
