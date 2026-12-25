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

/** A kept report. One from before `about` and `sentBy` were added has neither. */
export type Issue = {
  number: number;
  title: string;
  body: string;
  created_at: string;
  about?: string;
  sentBy?: string;
};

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

// Kept only by createPull below, so each one has this shape.
const readPulls = (repo: string) => readList(pullsFile(repo)) as Pull[];

/** The open pull requests of a local repo. */
export function listOpenPulls(repo: string): Promise<PullRequest[]> {
  return Promise.resolve(readPulls(repo).filter((pull) => pull.state === 'open'));
}

/** An open pull request of a local repo, or a 404 error like GitHub's. */
export function findOpenPull(repo: string, number: number): PullRequest {
  const found = readPulls(repo).find((pull) => pull.number === number && pull.state === 'open');
  if (found === undefined) throw httpError(404, 'Not Found');
  return found;
}

/** Marks a pull request of a local repo as closed. */
export function markClosed(repo: string, number: number): void {
  const pulls = readPulls(repo);
  writeList(
    pullsFile(repo),
    pulls.map((pull) => (pull.number === number ? { ...pull, state: 'closed' } : pull)),
  );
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
export function listIssues(repo: string): Issue[] {
  // Kept only by createIssue below, so each one has this shape.
  return readList(issuesFile(repo)) as Issue[];
}

/** Forgets every issue of the repo named. */
export function clearIssues(repo: string): void {
  writeList(issuesFile(repo), []);
}

/** The project an issue is about. An issue from before `about` was added names it only at the end of its title. */
export function aboutOf(issue: Issue): string {
  return issue.about ?? issue.title.replace('Report: Project ', '');
}

/** Forgets the issues about one project, up to the number given: a later one may not have been read yet. */
export function clearIssuesAbout(repo: string, about: string, upTo: number): void {
  const kept = listIssues(repo).filter((issue) => aboutOf(issue) !== about || issue.number > upTo);
  writeList(issuesFile(repo), kept);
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
  const list = listIssues(repo);
  // Never a number used before, even by one forgotten since: dismissing reports up to a number counts on it.
  const number = Math.max(Date.now(), (list.at(-1)?.number ?? 0) + 1);
  if (list.length >= MOST_REPORTS) {
    const spare = findSpare(list, issue);
    if (spare === -1) return Promise.reject(httpError(507, 'planet-full'));
    list.splice(spare, 1);
  }
  const created = { number, state: 'open', created_at: new Date().toISOString(), ...issue };
  writeList(issuesFile(repo), [...list, created]);
  return Promise.resolve();
}
