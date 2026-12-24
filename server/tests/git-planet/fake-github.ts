import { createHash } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import { vi } from 'vitest';
import { fieldOf } from '../../json.ts';

/** The GitHub calls Planet makes, as mocks a test can set and check. No test ever reaches the real GitHub. */
export const github = {
  request: vi.fn(),
  downloadZipballArchive: vi.fn(),
  createIssue: vi.fn(),
};

type OnError = (error: unknown) => unknown;

/** Stands in for the `octokit` package's client: `vi.mock('octokit', ...)` gives it to Planet. */
export class FakeOctokit {
  private onError: OnError = (error) => {
    throw error;
  };
  hook = {
    error: (_name: string, onError: OnError) => {
      this.onError = onError;
    },
  };
  request = async (route: string, params: unknown): Promise<unknown> => {
    try {
      return await github.request(route, params);
    } catch (error) {
      return this.onError(error);
    }
  };
  rest = {
    repos: { downloadZipballArchive: github.downloadZipballArchive },
    issues: { create: github.createIssue },
  };
}

/** The error GitHub's client throws for a missing repo or file. */
export function notFound(): Error {
  return Object.assign(new Error('Not Found'), { status: 404 });
}

/** An error GitHub's client throws, with GitHub's own words. */
export function gitHubError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

// Past this the contents API sends no content.
const MOST_CONTENT_BYTES = 1_000_000;
const USUAL_PAGE_SIZE = 30;

type FakeFile = { content: Buffer; sha: string };
type FakeFiles = Map<string, FakeFile>;

const shaOf = (content: Buffer) => createHash('sha1').update(content).digest('hex');

function contentAnswer({ content, sha }: FakeFile) {
  const isBig = content.length > MOST_CONTENT_BYTES;
  const encoding = isBig ? 'none' : 'base64';
  return {
    data: { type: 'file', encoding, content: isBig ? '' : content.toString('base64'), sha },
  };
}

/** What the contents API answers for a file holding `value` as JSON. */
export function fileAnswer(value: unknown) {
  const content = Buffer.from(JSON.stringify(value));
  return contentAnswer({ content, sha: shaOf(content) });
}

function text(params: unknown, name: string): string {
  return String(fieldOf(params, name));
}

function pageOf(list: readonly unknown[], params: unknown) {
  const size = Number(fieldOf(params, 'per_page') ?? USUAL_PAGE_SIZE);
  const page = Number(fieldOf(params, 'page') ?? 1);
  return { data: list.slice((page - 1) * size, page * size) };
}

const changing = new Set<FakeFiles>();

async function putFile(files: FakeFiles, params: unknown) {
  if (changing.has(files)) throw gitHubError(409, 'is at another commit but expected this one');
  changing.add(files);
  await setImmediate();
  changing.delete(files);
  const path = text(params, 'path');
  const sha = files.get(path)?.sha;
  if (sha !== undefined && fieldOf(params, 'sha') === undefined) {
    throw gitHubError(422, '"sha" wasn\'t supplied.');
  }
  if (fieldOf(params, 'sha') !== sha) throw gitHubError(409, `${path} does not match`);
  const content = Buffer.from(text(params, 'content'), 'base64');
  files.set(path, { content, sha: shaOf(content) });
  return { data: { commit: { sha: shaOf(content) } } };
}

function readContents(files: FakeFiles, path: string) {
  if (path === '') {
    const list = [...files].map(([name, { content, sha }]) => {
      return { type: 'file', path: name, size: content.length, sha };
    });
    return { data: list };
  }
  const file = files.get(path);
  if (file === undefined) throw notFound();
  return contentAnswer(file);
}

function readBlob(files: FakeFiles, sha: string) {
  const file = [...files.values()].find((each) => each.sha === sha);
  if (file === undefined) throw notFound();
  return { data: { sha, encoding: 'base64', content: file.content.toString('base64') } };
}

/** A tiny GitHub that keeps the repos and files Planet makes, and is as strict as the real one where it matters: no
 * content over 1 MB, no two changes to a repo at once, and lists in pages. Hand `answer` to `github.request`. */
export function makeFakeRepos() {
  const repos = new Map<string, FakeFiles>();
  // The same lists for every repo; a test fills them.
  const lists: { commits: unknown[]; pulls: unknown[] } = { commits: [], pulls: [] };

  function createRepo(name: string) {
    if (repos.has(name)) throw gitHubError(422, 'name already exists on this account');
    repos.set(name, new Map());
    return { data: { name, html_url: `https://github.com/test-org/${name}` } };
  }

  const answer = async (route: string, params: unknown): Promise<unknown> => {
    if (route === 'POST /orgs/{org}/repos') return createRepo(text(params, 'name'));
    const repo = text(params, 'repo');
    const files = repos.get(repo);
    if (files === undefined) throw notFound();
    switch (route) {
      case 'DELETE /repos/{owner}/{repo}':
        repos.delete(repo);
        return { status: 204 };
      case 'PUT /repos/{owner}/{repo}/contents/{path}':
        return putFile(files, params);
      case 'GET /repos/{owner}/{repo}/contents/{path}':
        return readContents(files, text(params, 'path'));
      case 'GET /repos/{owner}/{repo}/git/blobs/{file_sha}':
        return readBlob(files, text(params, 'file_sha'));
      case 'GET /repos/{owner}/{repo}/commits':
        return pageOf(lists.commits, params);
      case 'GET /repos/{owner}/{repo}/pulls':
        return pageOf(lists.pulls, params);
      default:
        return { data: {} };
    }
  };
  return { repos, lists, answer };
}
