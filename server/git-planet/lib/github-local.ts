import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { FileToPut, GitHost, NewBranch, RepoFile } from './git-host.ts';
import { httpError } from './http-error.ts';
import { branchSha, commitFile, git, gitBytes, emptyUnlessBusy } from './local-git.ts';
import { existingRepoFolder, isSafeName, localHtmlUrl, repoFolder } from './local-github-paths.ts';
import {
  createIssue,
  createPull,
  findOpenPull,
  listOpenPulls,
  markClosed,
} from './local-github-records.ts';
import { gitEnvironment } from './run-git.ts';
import { checkSpace, folderBytes, noteSize } from './storage.ts';
import { inTurn } from './turns.ts';

const MAIN = 'main';
// Only a plain branch name or commit sha. Git reads more into other signs, like an option or a search.
const SAFE_REF = /^[A-Za-z0-9._][A-Za-z0-9._-]*$/;
// Each branch is a file of its own on the disk. More than the open offers a project may have.
const MOST_BRANCHES = 80;
const BRANCH_BYTES = 4_096;
// A new project may be this big, so one is started only when all of it surely fits.
const MOST_NEW_BYTES = 10_000_000;
// The newest versions the app lists; older ones stay in the repo.
const MOST_COMMITS_LISTED = 500;
// Fields of one commit in `git log`, and commits, split by characters no message holds.
const FIELD = '\x1f';
const RECORD = '\x1e';

function checkRef(ref: string): string {
  if (!SAFE_REF.test(ref)) throw httpError(404, 'Not Found');
  return ref;
}

async function fileSha(folder: string, path: string, ref: string): Promise<string | undefined> {
  const sha = await git(folder, [
    'rev-parse',
    '--verify',
    '--quiet',
    `${checkRef(ref)}:${path}`,
  ]).catch(emptyUnlessBusy);
  return sha === '' ? undefined : sha;
}

async function getFileSha(repo: string, path: string, ref = MAIN): Promise<string> {
  const sha = await fileSha(existingRepoFolder(repo), path, ref);
  if (sha === undefined) throw httpError(404, 'Not Found');
  return sha;
}

async function saveBytes(repo: string, ref?: string): Promise<number> {
  const sha = await getFileSha(repo, 'projectData.json', ref);
  return Number(await git(existingRepoFolder(repo), ['cat-file', '-s', sha]));
}

async function getFile(repo: string, path: string, ref = MAIN): Promise<RepoFile> {
  const sha = await getFileSha(repo, path, ref);
  const content = await gitBytes(existingRepoFolder(repo), ['cat-file', 'blob', sha]);
  return { base64: content.toString('base64'), text: content.toString(), sha };
}

// Like GitHub: replacing a file needs the sha of the one replaced, and a branch other than main must exist.
async function putFile(repo: string, file: FileToPut): Promise<string> {
  const folder = existingRepoFolder(repo);
  const branch = checkRef(file.branch ?? MAIN);
  // One change at a time per repo, like GitHub: two at once would both build on the same newest commit.
  return inTurn(folder, async () => {
    const content = Buffer.from(file.base64, 'base64');
    checkSpace(folder, content.length);
    if (branch !== MAIN && (await branchSha(folder, branch)) === undefined)
      throw httpError(404, 'Branch not found');
    const current = await fileSha(folder, file.path, branch);
    if (current !== undefined && file.sha === undefined)
      throw httpError(422, '"sha" wasn\'t supplied.');
    if (current !== undefined && file.sha !== current)
      throw httpError(409, `${file.path} does not match ${String(file.sha)}`);
    await commitFile(folder, {
      path: file.path,
      content,
      message: file.message,
      branch,
    });
    noteSize(folder);
    return (await branchSha(folder, branch)) ?? '';
  });
}

async function listCommits(repo: string): Promise<unknown[]> {
  const folder = existingRepoFolder(repo);
  if ((await branchSha(folder, MAIN)) === undefined) return [];
  const log = await git(folder, [
    'log',
    `--max-count=${MOST_COMMITS_LISTED}`,
    `--format=%H${FIELD}%an${FIELD}%ae${FIELD}%aI${FIELD}%B${RECORD}`,
    MAIN,
  ]);
  return log
    .split(RECORD)
    .map((record) => record.trim())
    .filter((record) => record !== '')
    .map((record) => {
      const [sha = '', name, email, date, message = ''] = record.split(FIELD);
      const author = { name, email, date };
      return {
        sha,
        html_url: localHtmlUrl(repo, `/commit/${sha}`),
        commit: { message: message.trim(), author, committer: author },
      };
    });
}

async function createBranch(repo: string, branch: string, sha: string): Promise<NewBranch> {
  const folder = existingRepoFolder(repo);
  const ref = `refs/heads/${checkRef(branch)}`;
  await inTurn(folder, async () => {
    checkSpace(folder, BRANCH_BYTES);
    const branches = await git(folder, ['for-each-ref', '--format=%(refname)', 'refs/heads']);
    if (branches.split('\n').length >= MOST_BRANCHES) throw httpError(413, 'too-many-branches');
    await git(folder, ['check-ref-format', ref]).catch(() => {
      throw httpError(422, 'Reference name is not valid');
    });
    // The empty old value makes git refuse a branch that is there already.
    await git(folder, ['update-ref', ref, checkRef(sha), '']).catch(() => {
      throw httpError(422, 'Reference already exists');
    });
    noteSize(folder);
  });
  return { ref, object: { sha }, url: localHtmlUrl(repo, `/tree/${branch}`) };
}

// Git throws away what only that branch held. A branch that is gone already is fine.
async function removeBranch(folder: string, branch: string): Promise<void> {
  await git(folder, ['update-ref', '-d', `refs/heads/${checkRef(branch)}`]);
  await git(folder, ['prune', '--expire=now']);
  noteSize(folder);
}

async function deleteBranch(repo: string, branch: string): Promise<void> {
  const folder = existingRepoFolder(repo);
  await inTurn(folder, () => removeBranch(folder, branch));
}

// GitHub keeps a closed pull request's commits. Here its branch goes first, so when that fails it can be closed again.
async function closePull(repo: string, number: number): Promise<void> {
  const folder = existingRepoFolder(repo);
  await inTurn(folder, async () => {
    await removeBranch(folder, findOpenPull(repo, number).head.ref);
    markClosed(repo, number);
  });
}

/** Keeps each repo as a bare git repository on this computer, and answers the way GitHub does. Nothing leaves it. */
export const githubLocal: GitHost = {
  async createRepo(name, description) {
    const folder = repoFolder(name);
    if (existsSync(folder))
      throw httpError(422, 'Repository creation failed: name already exists on this account');
    // A deleted project with this name may still be counted.
    noteSize(folder);
    checkSpace(folder, MOST_NEW_BYTES);
    mkdirSync(folder, { recursive: true });
    // With no template, the repo gets no example hooks, which only take space.
    try {
      await git(folder, ['init', '--bare', '--template=', '--initial-branch', MAIN]);
    } catch (error) {
      // An empty folder would keep the name taken.
      rmSync(folder, { recursive: true, force: true });
      throw error;
    }
    writeFileSync(join(folder, 'description'), description);
    return { name, htmlUrl: localHtmlUrl(name) };
  },
  async deleteRepo(repo) {
    const folder = repoFolder(repo);
    // After a save that is still being written, so none is left half there.
    await inTurn(folder, () => rm(folder, { recursive: true, force: true }));
    noteSize(folder);
  },
  getDescription(repo) {
    return Promise.resolve(readFileSync(join(existingRepoFolder(repo), 'description'), 'utf8'));
  },
  setTopics(repo, names) {
    writeFileSync(join(existingRepoFolder(repo), 'planet-topics.json'), JSON.stringify(names));
    return Promise.resolve();
  },
  getFile,
  getFileSha,
  saveBytes,
  putFile,
  listCommits,
  async getBranchSha(repo, branch) {
    const sha = await branchSha(existingRepoFolder(repo), checkRef(branch));
    if (sha === undefined) throw httpError(404, 'Not Found');
    return sha;
  },
  createBranch,
  deleteBranch,
  listOpenPulls,
  createPull,
  closePull,
  async downloadZip(repo) {
    const folder = existingRepoFolder(repo);
    if ((await branchSha(folder, MAIN)) === undefined) throw httpError(404, 'Not Found');
    return gitBytes(folder, ['archive', '--format=zip', `--prefix=${repo}-${MAIN}/`, MAIN]);
  },
  createIssue,
  repoUrl(repo) {
    return localHtmlUrl(repo);
  },
  cloneUrl(repo) {
    return existingRepoFolder(repo);
  },
  pushAccess(repo) {
    return Promise.resolve({ url: existingRepoFolder(repo), env: gitEnvironment() });
  },
  sizeOf(repo) {
    return isSafeName(repo) ? folderBytes(repoFolder(repo)) : 0;
  },
  noteSize(repo) {
    noteSize(repoFolder(repo));
  },
};
