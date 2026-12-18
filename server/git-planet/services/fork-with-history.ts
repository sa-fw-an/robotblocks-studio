import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { getGitHost } from '../lib/choose-git-host.ts';
import { makeForkMeta } from './fork-repo.ts';
import type { ForkNames } from './fork-repo.ts';

const runFile = promisify(execFile);
const BOT = { name: 'Planet Bot', email: 'planet-bot@users.noreply.github.com' };

/** What a fork with history gives back: its repo, its owner key, its save and its description. */
export type ForkWithHistory = {
  repoName: string;
  key: string;
  success: boolean;
  projectData: unknown;
  description: string;
};

function readJsonFile(path: string, fallback: unknown): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
}

// The commit says who made it through the environment, and skips hooks, so no git setting on this computer changes it.
async function commitNewMeta(folder: string, meta: unknown): Promise<void> {
  writeFileSync(join(folder, 'metaData.json'), JSON.stringify(meta, null, 2));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: BOT.name,
    GIT_AUTHOR_EMAIL: BOT.email,
    GIT_COMMITTER_NAME: BOT.name,
    GIT_COMMITTER_EMAIL: BOT.email,
  };
  await runFile('git', ['-C', folder, 'add', 'metaData.json'], { env });
  await runFile(
    'git',
    ['-C', folder, 'commit', '--no-verify', '-m', 'Update metaData.json with new hashedKey'],
    { env },
  );
}

/** Copies a project into a new repo with all its commits, plus one that gives it a new owner key. */
export async function forkWithHistory(
  originalRepo: string,
  names: ForkNames,
): Promise<ForkWithHistory> {
  const host = getGitHost();
  const repoName = `${originalRepo}-fork-${randomUUID()}`;
  const folder = mkdtempSync(join(tmpdir(), 'planet-fork-'));
  try {
    // Every project repo is public, so cloning needs no token.
    await runFile('git', ['clone', host.cloneUrl(originalRepo), folder]);
    await host.createRepo(repoName, `Fork with history of ${originalRepo}`);
    const oldMeta = readJsonFile(join(folder, 'metaData.json'), { theme: 'default' });
    const { key, meta } = makeForkMeta(host.repoUrl(originalRepo), oldMeta, names);
    await commitNewMeta(folder, meta);
    const push = await host.pushAccess(repoName);
    await runFile('git', ['-C', folder, 'push', push.url, 'HEAD:main'], { env: push.env });
    const projectData = readJsonFile(join(folder, 'projectData.json'), {});
    const description = await host.getDescription(originalRepo);
    return { repoName, key, success: true, projectData, description };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
