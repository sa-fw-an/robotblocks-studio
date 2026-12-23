import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FileToPut, GitHost, RepoFile } from './git-host.ts';
import { httpError } from './http-error.ts';
import { branchSha, commitFile, git, gitBytes } from './local-git.ts';
import { existingRepoFolder, isSafeName, localHtmlUrl, repoFolder } from './local-github-paths.ts';
import { createIssue, createPull, listOpenPulls } from './local-github-records.ts';
import { gitEnvironment } from './run-git.ts';
import { checkSpace, folderBytes, noteSize } from './storage.ts';

const MAIN = 'main';
// Only a plain branch name or commit sha. Git reads more into other signs, like an option or a search.
const SAFE_REF = /^[A-Za-z0-9._][A-Za-z0-9._/-]*$/;
// A new project may be this big, so one is started only when all of it surely fits.
const MOST_NEW_BYTES = 10_000_000;
// The newest versions the app lists; older ones stay in the repo.
const MOST_COMMITS_LISTED = 500;
// Fields of one commit in `git log`, and commits, split by characters no message holds.
const FIELD = '\x1f';
const RECORD = '\x1e';
const writing = new Map<string, Promise<unknown>>();

// One change at a time per repo, like GitHub: two at once would both build on the same newest commit.
function inTurn<Result>(folder: string, work: () => Promise<Result>): Promise<Result> {
  const turn = (writing.get(folder) ?? Promise.resolve()).then(work, work);
  const ended = turn.then(
    () => undefined,
    () => undefined,
  );
  writing.set(folder, ended);
  // The last in line leaves nothing behind.
  void ended.then(() => {
    if (writing.get(folder) === ended) writing.delete(folder);
  });
  return turn;
}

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
  ]).catch(() => '');
  return sha === '' ? undefined : sha;
}

async function getFile(repo: string, path: string, ref = MAIN): Promise<RepoFile> {
  const folder = existingRepoFolder(repo);
  const sha = await fileSha(folder, path, ref);
  if (sha === undefined) throw httpError(404, 'Not Found');
  const content = await gitBytes(folder, ['cat-file', 'blob', sha]);
  return { base64: content.toString('base64'), text: content.toString(), sha };
}

// Like GitHub: replacing a file needs the sha of the one replaced, and a branch other than main must exist.
async function putFile(repo: string, file: FileToPut): Promise<void> {
  const folder = existingRepoFolder(repo);
  const branch = checkRef(file.branch ?? MAIN);
  await inTurn(folder, async () => {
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

/** Keeps each repo as a bare git repository on this computer, and answers the way GitHub does. Nothing leaves it. */
export const githubLocal: GitHost = {
  async createRepo(name, description) {
    const folder = repoFolder(name);
    if (existsSync(folder))
      throw httpError(422, 'Repository creation failed: name already exists on this account');
    checkSpace(folder, MOST_NEW_BYTES);
    mkdirSync(folder, { recursive: true });
    // With no template, the repo gets no example hooks, which only take space.
    await git(folder, ['init', '--bare', '--template=', '--initial-branch', MAIN]);
    writeFileSync(join(folder, 'description'), description);
    return { name, htmlUrl: localHtmlUrl(name) };
  },
  getDescription(repo) {
    return Promise.resolve(readFileSync(join(existingRepoFolder(repo), 'description'), 'utf8'));
  },
  setTopics(repo, names) {
    writeFileSync(join(existingRepoFolder(repo), 'planet-topics.json'), JSON.stringify(names));
    return Promise.resolve();
  },
  getFile,
  putFile,
  listCommits,
  async getBranchSha(repo, branch) {
    const sha = await branchSha(existingRepoFolder(repo), checkRef(branch));
    if (sha === undefined) throw httpError(404, 'Not Found');
    return sha;
  },
  async createBranch(repo, branch, sha) {
    const folder = existingRepoFolder(repo);
    const ref = `refs/heads/${checkRef(branch)}`;
    await git(folder, ['check-ref-format', ref]).catch(() => {
      throw httpError(422, 'Reference name is not valid');
    });
    // The empty old value makes git refuse a branch that is there already.
    await git(folder, ['update-ref', ref, checkRef(sha), '']).catch(() => {
      throw httpError(422, 'Reference already exists');
    });
    return { ref, object: { sha }, url: localHtmlUrl(repo, `/tree/${branch}`) };
  },
  listOpenPulls,
  createPull,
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
