import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { NewIssue, NewPull, PullRequest } from './git-host.ts';
import { httpError } from './http-error.ts';
import { branchSha } from './local-git.ts';
import {
  existingRepoFolder,
  isSafeName,
  localGithubDir,
  localHtmlUrl,
  localOrg,
  repoFolder,
} from './local-github-paths.ts';

// Reports past this many only take the place of one that no longer matters, so they can't fill the disk.
const MOST_REPORTS = 1_000;

// Reports kept before `about` and `sentBy` were added have neither.
type Issue = { number: number; about?: string; sentBy?: string };

type Pull = PullRequest & { number: number; state: string };

// Pull requests and issues are not part of git itself, so the stand-in keeps them as JSON lists.
function readList(path: string): unknown[] {
  if (!existsSync(path)) return [];
  const list: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(list) ? list : [];
}

function writeList(path: string, list: unknown[]): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(list, null, 2));
}

function pullsFile(repo: string): string {
  return join(existingRepoFolder(repo), 'planet-pulls.json');
}

/** The open pull requests of a local repo. */
export function listOpenPulls(repo: string): Promise<PullRequest[]> {
  // Kept only by createPull below, so each one has this shape.
  const pulls = readList(pullsFile(repo)) as Pull[];
  return Promise.resolve(pulls.filter((pull) => pull.state === 'open'));
}

/** Marks an open pull request of a local repo as closed, and gives back its branch. */
export function takeOutPull(repo: string, number: number): string {
  const path = pullsFile(repo);
  // Kept only by createPull below, so each one has this shape.
  const pulls = readList(path) as Pull[];
  const closing = pulls.find((pull) => pull.number === number && pull.state === 'open');
  if (closing === undefined) throw httpError(404, 'Not Found');
  writeList(
    path,
    pulls.map((pull) => (pull === closing ? { ...pull, state: 'closed' } : pull)),
  );
  return closing.head.ref;
}

/** Opens a pull request in a local repo, from a branch that exists, and answers it the way GitHub does. */
export async function createPull(repo: string, pull: NewPull): Promise<{ html_url: string }> {
  const path = pullsFile(repo);
  if ((await branchSha(existingRepoFolder(repo), pull.head)) === undefined) {
    throw httpError(422, 'Validation Failed: head branch not found');
  }
  const list = readList(path);
  const number = list.length + 1;
  const created = {
    number,
    title: pull.title,
    body: pull.body,
    state: 'open',
    bytes: pull.bytes,
    html_url: localHtmlUrl(repo, `/pull/${number}`),
    head: { ref: pull.head },
    base: { ref: pull.base },
    created_at: new Date().toISOString(),
  };
  writeList(path, [...list, created]);
  return created;
}

function issuesFile(repo: string): string {
  return join(localGithubDir(), 'issues', localOrg(), `${repo}.json`);
}

/** Every issue kept for the repo named, oldest first. */
export function listIssues(repo: string): unknown[] {
  return readList(issuesFile(repo));
}

/** Forgets every issue of the repo named. */
export function clearIssues(repo: string): void {
  writeList(issuesFile(repo), []);
}

const hasRepo = (repo: string) => isSafeName(repo) && existsSync(repoFolder(repo));

// The oldest report that can go: its project is gone, or the same caller reported the same project again later.
function findSpare(list: Issue[], newest: NewIssue): number {
  const lastFrom = new Map<string | undefined, number>(
    list.map((issue, index) => [issue.sentBy, index]),
  );
  lastFrom.set(newest.sentBy, list.length);
  return list.findIndex(
    ({ about, sentBy }, index) =>
      about !== undefined && (!hasRepo(about) || lastFrom.get(sentBy) !== index),
  );
}

/** Keeps a new issue, like a report, for the repo named. The repo needs not exist, so reports are never lost. */
export function createIssue(repo: string, issue: NewIssue): Promise<void> {
  if (!isSafeName(repo)) return Promise.reject(httpError(404, 'Not Found'));
  const path = issuesFile(repo);
  // Kept only by this function, so each one has this shape.
  const list = readList(path) as Issue[];
  const number = (list.at(-1)?.number ?? 0) + 1;
  if (list.length >= MOST_REPORTS) {
    const spare = findSpare(list, issue);
    if (spare === -1) return Promise.reject(httpError(507, 'planet-full'));
    list.splice(spare, 1);
  }
  const created = { number, state: 'open', created_at: new Date().toISOString(), ...issue };
  writeList(path, [...list, created]);
  return Promise.resolve();
}
