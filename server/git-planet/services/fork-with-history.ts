import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getGitHost } from '../lib/choose-git-host.ts';
import { runGit } from '../lib/run-git.ts';
import { encodeSave, makeForkMeta, shortName } from './fork-repo.ts';
import { orUndoRepo } from './undo-new-repo.ts';

const BOT = { name: 'Planet Bot', email: 'planet-bot@users.noreply.github.com' };

/** What a fork with history gives back: its repo, its save and its description. */
export type ForkWithHistory = {
  repoName: string;
  projectData: string;
  description: string;
};

function readJsonFile(path: string, fallback: unknown): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
}

// The commit says who made it through the environment, and skips hooks.
async function commitNewMeta(folder: string, meta: unknown): Promise<void> {
  writeFileSync(join(folder, 'metaData.json'), JSON.stringify(meta, null, 2));
  const env = {
    GIT_AUTHOR_NAME: BOT.name,
    GIT_AUTHOR_EMAIL: BOT.email,
    GIT_COMMITTER_NAME: BOT.name,
    GIT_COMMITTER_EMAIL: BOT.email,
  };
  await runGit(['-C', folder, 'add', 'metaData.json'], env);
  await runGit(
    ['-C', folder, 'commit', '--no-verify', '-m', 'Update metaData.json for the new copy'],
    env,
  );
}

/** Copies a project into a new repo with all its commits, plus one that says where it came from. */
export async function forkWithHistory(
  originalRepo: string,
  projectName: string,
): Promise<ForkWithHistory> {
  const host = getGitHost();
  // A deleted project fails here with a 404; cloning would only say that git failed.
  await host.getBranchSha(originalRepo, 'main');
  const newName = `${shortName(originalRepo)}-fork-${randomUUID()}`;
  const folder = mkdtempSync(join(tmpdir(), 'planet-fork-'));
  try {
    // Every project repo is public, so cloning needs no token.
    await runGit(['clone', '--', host.cloneUrl(originalRepo), folder]);
    const { name: repoName } = await host.createRepo(
      newName,
      `Fork with history of ${originalRepo}`,
    );
    return await orUndoRepo(repoName, async () => {
      const oldMeta = readJsonFile(join(folder, 'metaData.json'), { theme: 'default' });
      const meta = makeForkMeta(host.repoUrl(originalRepo), oldMeta, projectName);
      await commitNewMeta(folder, meta);
      const push = await host.pushAccess(repoName);
      await runGit(['-C', folder, 'push', '--', push.url, 'HEAD:main'], push.env);
      host.noteSize(repoName);
      const projectData = encodeSave(readFileSync(join(folder, 'projectData.json'), 'utf8'));
      const description = await host.getDescription(originalRepo);
      return { repoName, projectData, description };
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
